import { gunzipSync } from "node:zlib";
import { parquetReadObjects } from "hyparquet";
import { describe, expect, it } from "vitest";
import type { GeoFeature } from "../collector/lib/define.ts";
import type { Manifest, ManifestEntry } from "../collector/lib/manifest.ts";
import { dayRows, layerOf, parquetBytes, representativePoint } from "../collector/lib/parquet.ts";

/** hyparquet reads only what it has a decompressor for; GZIP comes from Node. */
const GUNZIP = {
  GZIP: (bytes: Uint8Array, outputLength: number) => new Uint8Array(gunzipSync(bytes)).subarray(0, outputLength),
};

const entry = (id: string, extra: Partial<ManifestEntry> = {}): ManifestEntry => ({
  id,
  name: id,
  repo: `owner/${id}`,
  category: "nature",
  theme: "hazards",
  description: "",
  style: "point",
  count: 1,
  status: "ok",
  updatedAt: null,
  checkedAt: "2026-12-11T05:00:00Z",
  ...extra,
});

const point = (title: string, lon: number, lat: number, rest: Partial<GeoFeature["properties"]> = {}): GeoFeature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { title, ...rest },
});

describe("representative points", () => {
  it("is the point itself, the middle vertex of a line and the mean of an outer ring", () => {
    expect(representativePoint({ type: "Point", coordinates: [1, 2] })).toEqual([1, 2]);
    expect(
      representativePoint({
        type: "LineString",
        coordinates: [
          [0, 0],
          [1, 1],
          [5, 5],
        ],
      }),
    ).toEqual([1, 1]);
    const ring: [number, number][] = [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
    ];
    expect(representativePoint({ type: "Polygon", coordinates: [ring] })).toEqual([2, 2]);
  });

  it("takes the part with the most vertices of a multi-part geometry", () => {
    const short: [number, number][] = [
      [0, 0],
      [1, 1],
    ];
    const long: [number, number][] = [
      [10, 10],
      [11, 11],
      [12, 12],
    ];
    expect(representativePoint({ type: "MultiLineString", coordinates: [short, long] })).toEqual([11, 11]);
    const tri = (x: number): [number, number][] => [
      [x, 0],
      [x + 3, 0],
      [x, 3],
      [x, 0],
    ];
    const box: [number, number][] = [
      [20, 0],
      [22, 0],
      [22, 2],
      [20, 2],
      [20, 0],
    ];
    expect(representativePoint({ type: "MultiPolygon", coordinates: [[tri(0)], [box]] })).toEqual([20.8, 0.8]);
  });
});

describe("rows of a day", () => {
  const manifest: Manifest = {
    generatedAt: "2026-12-11T05:00:00Z",
    sources: [
      entry("a-quakes", { unit: "magnitude", license: "CC0-1.0" }),
      entry("military-aircraft-live", { theme: "flights", category: "transport" }),
      entry("c-solo"),
      entry("military-transport-flights", { theme: "flights", category: "transport" }),
      entry("d-no-file"),
    ],
  };
  const files: Record<string, GeoFeature[]> = {
    "a-quakes": [
      point("Quake", 10, 20, {
        value: 4.6,
        label: "M4.6",
        time: "2026-12-11T01:02:03.456Z",
        url: "https://example.org/q",
        key: "q1",
        firstSeen: "2026-12-10T05:00:00Z",
        extra: { depth_km: 10, tsunami: false },
      }),
    ],
    "military-aircraft-live": [point("F1", 1, 1)],
    "military-transport-flights": [point("F2", 2, 2)],
    "c-solo": [point("Solo", 3, 3, { time: "not a time", extra: {} })],
  };
  const rows = dayRows("2026-12-11", manifest, (id) => files[id]);

  it("names the layer a source is shown in, which is a merged layer for grouped sources", () => {
    expect(layerOf("a-quakes")).toBe("a-quakes");
    expect(layerOf("military-aircraft-live")).toBe("military-flights");
  });

  it("copies what the file knows, and what the manifest knows about the source", () => {
    expect(rows[0]).toMatchObject({
      day: "2026-12-11",
      layer_id: "a-quakes",
      source_id: "a-quakes",
      key: "q1",
      title: "Quake",
      lon: 10,
      lat: 20,
      geometry_type: "Point",
      value: 4.6,
      label: "M4.6",
      time: Date.parse("2026-12-11T01:02:03.456Z"),
      url: "https://example.org/q",
      first_seen: Date.parse("2026-12-10T05:00:00Z"),
      theme: "hazards",
      category: "nature",
      unit: "magnitude",
      license: "CC0-1.0",
      repo: "owner/a-quakes",
      extra: { depth_km: 10, tsunami: false },
    });
  });

  it("leaves out what is missing, and a source without a file", () => {
    const solo = rows.find((r) => r.source_id === "c-solo");
    expect(solo).toMatchObject({
      key: null,
      value: null,
      label: null,
      url: null,
      unit: null,
      license: null,
      extra: null,
    });
    expect(solo?.time).toBeNull(); // a time that cannot be read is no time
    expect(rows.some((r) => r.source_id === "d-no-file")).toBe(false);
  });

  it("keeps the members of a layer together", () => {
    const ids = rows.map((r) => r.source_id);
    expect(ids).toEqual(["a-quakes", "military-aircraft-live", "military-transport-flights", "c-solo"]);
  });
});

describe("the Parquet file", () => {
  it("reads back with every column, as a reader like DuckDB or pandas sees it", async () => {
    const manifest: Manifest = {
      generatedAt: "2026-12-11T05:00:00Z",
      sources: [entry("quakes", { unit: "magnitude" })],
    };
    const line: GeoFeature = {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: [
          [0, 0],
          [2, 2],
          [4, 4],
        ],
      },
      properties: { title: "Route", value: 1 },
    };
    const rows = dayRows("2026-12-11", manifest, () => [
      point("Quake", 10, 20, { value: 4.6, time: "2026-12-11T01:02:03Z", extra: { depth_km: 10 } }),
      line,
    ]);
    const buffer = parquetBytes(rows);
    // A Parquet file starts and ends with PAR1.
    const head = new TextDecoder().decode(new Uint8Array(buffer, 0, 4));
    const tail = new TextDecoder().decode(new Uint8Array(buffer, buffer.byteLength - 4, 4));
    expect([head, tail]).toEqual(["PAR1", "PAR1"]);

    const back = await parquetReadObjects({ file: buffer, utf8: true, compressors: GUNZIP });
    expect(back).toHaveLength(2);
    expect(back[0]).toMatchObject({
      layer_id: "quakes",
      source_id: "quakes",
      title: "Quake",
      lon: 10,
      lat: 20,
      geometry_type: "Point",
      value: 4.6,
      label: null,
      unit: "magnitude",
      theme: "hazards",
      category: "nature",
      repo: "owner/quakes",
    });
    expect(back[0].time).toEqual(new Date("2026-12-11T01:02:03Z"));
    expect(back[0].day).toEqual(new Date("2026-12-11T00:00:00Z"));
    expect(back[0].extra).toEqual({ depth_km: 10 });
    expect(back[1]).toMatchObject({ geometry_type: "LineString", lon: 2, lat: 2, extra: null });
    expect(back[1].geometry).toMatchObject({ type: "LineString" });
  });

  it("handles a day of many features across several row groups", async () => {
    const manifest: Manifest = { generatedAt: "2026-12-11T05:00:00Z", sources: [entry("many")] };
    const features = Array.from({ length: 45_000 }, (_, i) => point(`P${i}`, (i % 360) - 180, (i % 170) - 85));
    const back = await parquetReadObjects({
      file: parquetBytes(dayRows("2026-12-11", manifest, () => features)),
      columns: ["title"],
      utf8: true,
      compressors: GUNZIP,
    });
    expect(back).toHaveLength(45_000);
    expect(back[44_999].title).toBe("P44999");
  });
});
