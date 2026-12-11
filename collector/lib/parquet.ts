/**
 * One day of data as a flat table, for the Parquet archive (ADR 0052, docs/features/archive.md).
 *
 * Pure functions: `dayRows` turns the manifest and the sources' features into rows, `parquetBytes` writes them.
 * The files are read and written by `collector/parquet.ts`.
 */
import { gzipSync } from "node:zlib";
import type { SchemaElement } from "hyparquet";
import { type ColumnSource, parquetWriteBuffer, schemaFromColumnData } from "hyparquet-writer";
import type { GeoFeature } from "./define.ts";
import { ringCentroid } from "./geo.ts";
import { GROUPS } from "./groups.ts";
import type { Manifest } from "./manifest.ts";

/** One feature of one source on one day. Everything a person needs to query the day without the other files. */
export interface Row {
  day: string;
  layer_id: string;
  source_id: string;
  key: string | null;
  title: string;
  lon: number;
  lat: number;
  geometry_type: GeoFeature["geometry"]["type"];
  geometry: GeoFeature["geometry"];
  value: number | null;
  label: string | null;
  /** Milliseconds since 1970 (UTC); null when the source gave none or none that can be read. */
  time: number | null;
  url: string | null;
  first_seen: number | null;
  theme: string;
  category: string;
  unit: string | null;
  license: string | null;
  repo: string;
  /** The feature's `extra`; the writer stores it as JSON text. */
  extra: NonNullable<GeoFeature["properties"]["extra"]> | null;
}

const GROUP_OF = new Map(GROUPS.flatMap((g) => g.members.map((m) => [m, g.id] as const)));

/** The layer a source is shown in: its merged layer (ADR 0017), or the source itself. */
export const layerOf = (sourceId: string): string => GROUP_OF.get(sourceId) ?? sourceId;

const stamp = (iso: string | undefined): number | null => {
  const t = iso === undefined ? Number.NaN : Date.parse(iso);
  return Number.isFinite(t) ? t : null;
};

/**
 * A point to put the feature on a table: the point itself, the middle vertex of a line (so it lies on the line),
 * the mean of the outer ring's vertices for an area (as the map does, `ringCentroid`; it can lie outside a bent area).
 * Of several parts the one with the most vertices counts.
 */
export function representativePoint(g: GeoFeature["geometry"]): [number, number] {
  const longest = <T extends unknown[]>(parts: T[]): T => parts.reduce((a, b) => (b.length > a.length ? b : a));
  switch (g.type) {
    case "Point":
      return g.coordinates;
    case "LineString":
      return g.coordinates[Math.floor(g.coordinates.length / 2)];
    case "MultiLineString": {
      const line = longest(g.coordinates);
      return line[Math.floor(line.length / 2)];
    }
    case "Polygon":
      return ringCentroid(g.coordinates[0]);
    case "MultiPolygon":
      return ringCentroid(longest(g.coordinates.map((p) => p[0])));
  }
}

/**
 * The rows of a day, ordered by layer and source in manifest order, features as the source delivered them.
 * `read` returns a source's features, or undefined when there is no file for it.
 */
export function dayRows(day: string, manifest: Manifest, read: (id: string) => GeoFeature[] | undefined): Row[] {
  const rows: Row[] = [];
  // Rows of one layer stay together, so a reader can skip whole row groups by `layer_id`.
  const order = new Map<string, number>();
  for (const s of manifest.sources) if (!order.has(layerOf(s.id))) order.set(layerOf(s.id), order.size);
  const sources = [...manifest.sources].sort((a, b) => order.get(layerOf(a.id))! - order.get(layerOf(b.id))!);
  for (const s of sources) {
    const features = read(s.id);
    if (!features) continue;
    for (const f of features) {
      const p = f.properties;
      const [lon, lat] = representativePoint(f.geometry);
      rows.push({
        day,
        layer_id: layerOf(s.id),
        source_id: s.id,
        key: p.key ?? null,
        title: p.title ?? "", // a source should always give one; a missing one must not stop the day
        lon,
        lat,
        geometry_type: f.geometry.type,
        geometry: f.geometry,
        value: p.value ?? null,
        label: p.label ?? null,
        time: stamp(p.time),
        url: p.url ?? null,
        first_seen: stamp(p.firstSeen),
        theme: s.theme,
        category: s.category,
        unit: s.unit ?? null,
        license: s.license ?? null,
        repo: s.repo,
        extra: p.extra && Object.keys(p.extra).length > 0 ? p.extra : null,
      });
    }
  }
  return rows;
}

const col = <K extends keyof Row>(rows: Row[], name: K, type: ColumnSource["type"], nullable = true): ColumnSource => ({
  name,
  type,
  nullable,
  data: rows.map((r) => r[name]),
});

/** Rows per row group: small enough that a query for one layer skips most of the file. */
const ROW_GROUP = 20_000;

/**
 * The Parquet file for the rows. Strings are UTF-8, `geometry` is WKB with Parquet's GEOMETRY type, times are UTC
 * timestamps. GZIP comes with Node, so no compression library is needed.
 */
export function parquetBytes(rows: Row[], createdBy = "githubs-eye-view"): ArrayBuffer {
  const columnData: ColumnSource[] = [
    { name: "day", data: rows.map((r) => new Date(`${r.day}T00:00:00Z`)) },
    col(rows, "layer_id", "STRING", false),
    col(rows, "source_id", "STRING", false),
    col(rows, "key", "STRING"),
    col(rows, "title", "STRING", false),
    col(rows, "lon", "DOUBLE", false),
    col(rows, "lat", "DOUBLE", false),
    col(rows, "geometry_type", "STRING", false),
    { name: "geometry", type: "GEOMETRY", nullable: false, data: rows.map((r) => r.geometry) },
    col(rows, "value", "DOUBLE"),
    col(rows, "label", "STRING"),
    { name: "time", type: "TIMESTAMP", data: rows.map((r) => (r.time === null ? null : new Date(r.time))) },
    col(rows, "url", "STRING"),
    {
      name: "first_seen",
      type: "TIMESTAMP",
      data: rows.map((r) => (r.first_seen === null ? null : new Date(r.first_seen))),
    },
    col(rows, "theme", "STRING", false),
    col(rows, "category", "STRING", false),
    col(rows, "unit", "STRING"),
    col(rows, "license", "STRING"),
    col(rows, "repo", "STRING", false),
    col(rows, "extra", "JSON"),
  ];
  // Parquet's DATE has no short name in the writer.
  const day: SchemaElement = { name: "day", type: "INT32", converted_type: "DATE", repetition_type: "REQUIRED" };
  return parquetWriteBuffer({
    // With an explicit schema the columns must not carry a type of their own.
    columnData: columnData.map(({ type: _, ...c }) => c),
    schema: schemaFromColumnData({ columnData, schemaOverrides: { day } }),
    codec: "GZIP",
    compressors: { GZIP: (bytes: Uint8Array) => new Uint8Array(gzipSync(bytes)) },
    rowGroupSize: ROW_GROUP,
    createdBy,
  });
}
