/**
 * Compact form of a layer for the browser (ADR 0015). The map only needs positions and a size per feature;
 * titles and other properties are fetched in small chunks when someone clicks. Shared by the build (Node)
 * and the web app, so it must stay free of DOM and Node APIs.
 */

type Pos = number[];

export interface Feature {
  type: "Feature";
  geometry: { type: string; coordinates: any };
  properties: Record<string, any> | null;
}

export interface MapFile {
  /** Number of features. */
  n: number;
  /** Points: flat [lon, lat, …] in 1/10000 degree, sizes 0..100, and feature indexes if not 0..n-1. */
  pt?: { c: number[]; v: number[] | number; i?: number[] };
  /** Lines: [feature index, size, delta-encoded parts]. */
  ln?: [number, number, number[][]][];
  /** Polygons: [feature index, size, polygons of delta-encoded rings]. */
  pg?: [number, number, number[][][]][];
  /** Indexes of the features that are new since yesterday. */
  new?: number[];
  /** What the sizes stand for, one entry per source of the layer (a plain layer has one). */
  r?: (Range | null)[];
}

/** The values behind the smallest and the largest size. */
export interface Range {
  lo: number;
  hi: number;
  /** Some values lie outside: the extremes are cut off. */
  below?: boolean;
  above?: boolean;
}

export const DETAIL_CHUNK = 250;
const SCALE = 10_000;
const TOLERANCE = 0.005; // degrees, about 500 m

const valuesOf = (features: Feature[]) =>
  features.map((f) => f.properties?.value).filter((v): v is number => typeof v === "number");

/** The span of values that the sizes cover, or null when there is nothing to tell apart. */
export function sizeRange(features: Feature[]): Range | null {
  const sorted = valuesOf(features).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  // Robust range: ignore the extreme 2 % so one outlier does not flatten everything else.
  const lo = sorted[Math.floor(sorted.length * 0.02)];
  const hi = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.98))];
  if (lo === hi) return null;
  return { lo, hi, ...(sorted[0] < lo && { below: true }), ...(sorted[sorted.length - 1] > hi && { above: true }) };
}

/** Sizes 0..100 from `value`, so marker sizes are comparable across layers. */
export function sizes(features: Feature[]): number[] {
  if (valuesOf(features).length === 0) return features.map(() => 35);
  const range = sizeRange(features);
  return features.map((f) => {
    const v = f.properties?.value;
    if (typeof v !== "number") return 35;
    if (!range) return 50;
    return Math.round(Math.max(0, Math.min(1, (v - range.lo) / (range.hi - range.lo))) * 100);
  });
}

/** Douglas-Peucker line simplification. */
export function simplify(line: Pos[], tolerance = TOLERANCE): Pos[] {
  if (line.length <= 2) return line;
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = line[a];
    const dx = line[b][0] - ax;
    const dy = line[b][1] - ay;
    const len = dx * dx + dy * dy;
    let worst = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = line[i];
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len));
      const d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tolerance * tolerance) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

function packLine(line: Pos[]): number[] {
  const out: number[] = [];
  let px = 0;
  let py = 0;
  for (const [lon, lat] of line) {
    const x = Math.round(lon * SCALE);
    const y = Math.round(lat * SCALE);
    out.push(x - px, y - py);
    px = x;
    py = y;
  }
  return out;
}

function unpackLine(d: number[]): Pos[] {
  const out: Pos[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < d.length; i += 2) {
    x += d[i];
    y += d[i + 1];
    out.push([x / SCALE, y / SCALE]);
  }
  return out;
}

/** A ring needs four positions; keep the original when simplification would collapse it. */
function ring(r: Pos[]): number[] {
  const s = simplify(r);
  return packLine(s.length >= 4 ? s : r);
}

export function encodeLayer(
  features: Feature[],
  size: number[] = sizes(features),
  ranges: (Range | null)[] = [sizeRange(features)],
  fresh: number[] = [],
): MapFile {
  const c: number[] = [];
  const v: number[] = [];
  const index: number[] = [];
  const ln: NonNullable<MapFile["ln"]> = [];
  const pg: NonNullable<MapFile["pg"]> = [];
  features.forEach((f, i) => {
    const { type, coordinates } = f.geometry;
    if (type === "Point") {
      c.push(Math.round(coordinates[0] * SCALE), Math.round(coordinates[1] * SCALE));
      v.push(size[i]);
      index.push(i);
    } else if (type === "LineString" || type === "MultiLineString") {
      const parts: Pos[][] = type === "LineString" ? [coordinates] : coordinates;
      ln.push([i, size[i], parts.map((p) => packLine(simplify(p)))]);
    } else if (type === "Polygon" || type === "MultiPolygon") {
      const polys: Pos[][][] = type === "Polygon" ? [coordinates] : coordinates;
      pg.push([i, size[i], polys.map((p) => p.map(ring))]);
    }
  });
  const out: MapFile = { n: features.length };
  if (c.length > 0) {
    out.pt = { c, v: v.every((x) => x === v[0]) ? v[0] : v };
    if (index.some((x, k) => x !== k)) out.pt.i = index;
  }
  if (ln.length > 0) out.ln = ln;
  if (pg.length > 0) out.pg = pg;
  if (ranges.some((r) => r)) out.r = ranges;
  if (fresh.length > 0) out.new = fresh;
  return out;
}

/** One feature of the file: where it is and its index into the detail chunks. `random` returns 0 ≤ x < 1. */
export function randomSpot(
  m: MapFile,
  random: () => number = Math.random,
): { at: [number, number]; index: number } | null {
  const points = m.pt ? m.pt.c.length / 2 : 0;
  const lines = m.ln?.length ?? 0;
  const total = points + lines + (m.pg?.length ?? 0);
  if (total === 0) return null;
  const k = Math.floor(random() * total);
  if (k < points) {
    const { c, i } = m.pt!;
    return { at: [c[k * 2] / SCALE, c[k * 2 + 1] / SCALE], index: i ? i[k] : k };
  }
  // Lines and areas: their first vertex.
  const [index, , parts] = k - points < lines ? m.ln![k - points] : m.pg![k - points - lines];
  const first = (Array.isArray(parts[0][0]) ? parts[0][0] : parts[0]) as number[];
  return { at: [first[0] / SCALE, first[1] / SCALE], index };
}

/** Where feature `index` of the file is: its point, or the first vertex of its line or area. Null when it is not in it. */
export function spotOf(m: MapFile, index: number): [number, number] | null {
  if (m.pt) {
    const { c, i } = m.pt;
    const k = i ? i.indexOf(index) : index;
    if (k >= 0 && k * 2 < c.length) return [c[k * 2] / SCALE, c[k * 2 + 1] / SCALE];
  }
  const shape = m.ln?.find((x) => x[0] === index) ?? m.pg?.find((x) => x[0] === index);
  if (!shape) return null;
  const parts = shape[2] as number[] | number[][] | number[][][];
  // Lines hold parts of deltas, areas polygons of rings of deltas: the first vertex is the first two numbers.
  let first: unknown = parts;
  while (Array.isArray(first) && Array.isArray(first[0])) first = first[0];
  const [x, y] = first as number[];
  return x === undefined ? null : [x / SCALE, y / SCALE];
}

/** Back to GeoJSON. Each feature carries `_v` (size 0..1), `i` (index into the detail chunks) and `n` when new. */
export function decodeLayer(m: MapFile): { type: "FeatureCollection"; features: Feature[] } {
  const features: Feature[] = [];
  const fresh = new Set(m.new);
  const add = (type: string, coordinates: unknown, i: number, v: number) =>
    features.push({
      type: "Feature",
      geometry: { type, coordinates },
      properties: { _v: v / 100, i, ...(fresh.has(i) && { n: 1 }) },
    });
  if (m.pt) {
    const { c, v, i } = m.pt;
    for (let k = 0; k * 2 < c.length; k++) {
      add("Point", [c[k * 2] / SCALE, c[k * 2 + 1] / SCALE], i ? i[k] : k, typeof v === "number" ? v : v[k]);
    }
  }
  for (const [i, v, parts] of m.ln ?? []) add("MultiLineString", parts.map(unpackLine), i, v);
  for (const [i, v, polys] of m.pg ?? [])
    add(
      "MultiPolygon",
      polys.map((p) => p.map(unpackLine)),
      i,
      v,
    );
  return { type: "FeatureCollection", features };
}

/** Where a day's files are; without a day, the latest ones. */
export const dataRoot = (day?: string) => (day ? `data/history/${day}` : "data");

/** The past days in data/history/index.json; anything else in it is left out. */
export function daysIn(index: unknown): string[] {
  const days = (index as { days?: unknown } | null)?.days;
  return Array.isArray(days)
    ? days.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
    : [];
}

/** What popups of past days show: name and value. Everything else would not fit on the site (ADR 0030). */
export function brief(features: Feature[]): Feature[] {
  const keep = ["title", "label", "value", "_s"];
  return features.map((f) => ({
    ...f,
    properties: Object.fromEntries(Object.entries(f.properties ?? {}).filter(([k]) => keep.includes(k))),
  }));
}

/** Properties in feature order, cut into chunks of DETAIL_CHUNK. */
export function detailChunks(features: Feature[]): unknown[][] {
  const out: unknown[][] = [];
  for (let i = 0; i < features.length; i += DETAIL_CHUNK) {
    out.push(features.slice(i, i + DETAIL_CHUNK).map((f) => f.properties ?? {}));
  }
  return out;
}
