/**
 * The value of one feature over the last days (ADR 0043). Built from the daily archive at build time and drawn as a
 * small line in the popup. Shared by the build (Node) and the web app, so it must stay free of DOM and Node APIs.
 */
import { DETAIL_CHUNK, type Feature } from "./mapdata.ts";

/** What a series file holds: the days, oldest first with the latest data last, and per feature the values on them. */
export interface SeriesChunk {
  d: string[];
  /** Index of a feature within the layer → one value per day, `null` where the feature was not there. */
  s: Record<number, (number | null)[]>;
}

/** Which chunks of which layer have series: `data/series/index.json`. */
export type SeriesIndex = Record<string, number[]>;

const SIGNIFICANT = 4;

/**
 * What recognises a feature on another day: the key its source gave it, else its title and first position, like
 * "first seen" does (ADR 0028, 0032). In a merged layer the source counts too.
 */
export function nameOf(f: Feature): string {
  const p = f.properties ?? {};
  const source = p._s ?? 0;
  if (p.key !== undefined) return `${source}|key:${p.key}`;
  let at: any = f.geometry.coordinates;
  while (Array.isArray(at[0])) at = at[0];
  return `${source}|look:${p.title}|${at[0]},${at[1]}`;
}

const numberOf = (f: Feature): number | null => {
  const v = f.properties?.value;
  return typeof v === "number" && Number.isFinite(v) ? Number(v.toPrecision(SIGNIFICANT)) : null;
};

/** Names that occur once; a name that occurs twice cannot tell its features apart. */
function unique(features: Feature[]): Map<string, Feature> {
  const seen = new Map<string, Feature>();
  const twice = new Set<string>();
  for (const f of features) {
    const name = nameOf(f);
    if (seen.has(name)) twice.add(name);
    else seen.set(name, f);
  }
  for (const name of twice) seen.delete(name);
  return seen;
}

/**
 * The values of today's features on the past days, by index into `today`. `past` has one list per day, oldest
 * first. A feature gets a series if it has a value on at least two days and the value is not the same on all of
 * them: a flat line says little and would only cost bytes. Values keep four significant digits.
 */
export function buildSeries(today: Feature[], past: (Feature[] | undefined)[]): Map<number, (number | null)[]> {
  const days = past.map((list) => unique(list ?? []));
  const own = unique(today);
  const out = new Map<number, (number | null)[]>();
  today.forEach((f, i) => {
    const name = nameOf(f);
    if (own.get(name) !== f) return;
    const now = numberOf(f);
    if (now === null) return;
    const values = days.map((day) => {
      const before = day.get(name);
      return before ? numberOf(before) : null;
    });
    values.push(now);
    const seen = values.filter((v): v is number => v !== null);
    if (seen.length >= 2 && seen.some((v) => v !== seen[0])) out.set(i, values);
  });
  return out;
}

/** The series of a layer cut into the chunks of its detail files; a chunk without any series is left out. */
export function seriesChunks(
  today: Feature[],
  past: (Feature[] | undefined)[],
  days: string[],
): Map<number, SeriesChunk> {
  const chunks = new Map<number, SeriesChunk>();
  for (const [i, values] of buildSeries(today, past)) {
    const n = Math.floor(i / DETAIL_CHUNK);
    const chunk = chunks.get(n) ?? { d: days, s: {} };
    chunk.s[i] = values;
    chunks.set(n, chunk);
  }
  return chunks;
}

export interface Line {
  /** SVG path data for the line; a gap in the values starts a new piece. */
  path: string;
  /** Where each value is, for the dots. */
  dots: { x: number; y: number }[];
  min: number;
  max: number;
  /** Number of days from the first to the last, both counted. */
  span: number;
}

const DAY = 86_400_000;

/**
 * The line of a series in a box of `width` × `height` with `pad` around it. Days sit where they are in time, so a
 * missing day is a gap and not a squeeze. Null without two values.
 */
export function sparkline(
  days: string[],
  values: (number | null)[],
  width: number,
  height: number,
  pad = 3,
): Line | null {
  const points = days.flatMap((d, k) =>
    values[k] === null || values[k] === undefined ? [] : [{ t: Date.parse(d), v: values[k] as number }],
  );
  if (points.length < 2) return null;
  const t0 = points[0].t;
  const t1 = points[points.length - 1].t;
  const lo = Math.min(...points.map((p) => p.v));
  const hi = Math.max(...points.map((p) => p.v));
  const x = (t: number) => pad + (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * (width - 2 * pad));
  const y = (v: number) => height - pad - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * (height - 2 * pad);
  const dots = points.map((p) => ({ x: Number(x(p.t).toFixed(1)), y: Number(y(p.v).toFixed(1)) }));
  let path = "";
  let last = Number.NEGATIVE_INFINITY;
  points.forEach((p, k) => {
    // A day without a value breaks the line.
    path += `${p.t - last > DAY ? "M" : "L"}${dots[k].x} ${dots[k].y}`;
    last = p.t;
  });
  return { path, dots, min: lo, max: hi, span: Math.round((t1 - t0) / DAY) + 1 };
}
