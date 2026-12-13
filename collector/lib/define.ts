import type { Gazetteer } from "./gazetteer.ts";
import type { Theme } from "./themes.ts";

export type Category = "nature" | "transport" | "infrastructure" | "society";

/** How the web app draws a layer. */
export type LayerStyle = "point" | "heat" | "line" | "fill";

/** The collector keeps at most this many features per source (ADR 0006, 0024). */
export const MAX_FEATURES = 8000;

export interface GeoFeature {
  type: "Feature";
  geometry:
    | { type: "Point"; coordinates: [number, number] }
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "MultiLineString"; coordinates: [number, number][][] }
    | { type: "Polygon"; coordinates: [number, number][][] }
    | { type: "MultiPolygon"; coordinates: [number, number][][][] };
  properties: FeatureProps;
}

/**
 * Unified properties. `title` is shown as the popup heading. `value` (number) drives the
 * marker size; `label` is a short text version of it. Everything in `extra` is listed in the popup.
 */
export interface FeatureProps {
  title: string;
  value?: number;
  label?: string;
  time?: string;
  url?: string;
  /** Address (https) of a still image that its operator keeps up to date. The popup loads it on request (ADR 0055). */
  image?: string;
  extra?: Record<string, string | number | boolean | null>;
  /** What the source knows this feature by, where its title or position can change between runs (ADR 0032). */
  key?: string;
  /** Set by the collector, never by a source: when the feature first appeared (ADR 0028). */
  firstSeen?: string;
}

export interface SourceContext {
  /** https://raw.githubusercontent.com/{repo}/{branch}/{path} */
  raw(repo: string, branch: string, path: string): string;
  text(url: string, opts?: FetchOpts): Promise<string>;
  json<T = any>(url: string, opts?: FetchOpts): Promise<T>;
  bytes(url: string, opts?: FetchOpts): Promise<Uint8Array>;
  /** Lists the files in a directory of a repo via the GitHub git trees API (names sorted ascending). */
  listDir(repo: string, branch: string, dir: string): Promise<{ name: string; path: string; size: number }[]>;
  gaz: Gazetteer;
}

export interface FetchOpts {
  /** Abort when the body is larger than this (bytes). Default 80 MB. */
  maxBytes?: number;
  timeoutMs?: number;
  headers?: Record<string, string>;
  /** Set by the collector: aborts the requests of a source that ran out of time. */
  signal?: AbortSignal;
}

/**
 * How often the data a source reads is expected to change upstream. Decides when the source counts as stale in the
 * run report (`collector/lib/health.ts`, ADR 0050). Without it, 30 days apply.
 */
export type Cadence = "daily" | "weekly" | "monthly" | "yearly" | "static";

export interface SourceDef {
  /** kebab-case, unique, also the file name in data/ */
  id: string;
  name: string;
  /** owner/repo on GitHub */
  repo: string;
  category: Category;
  /** Group in the layer panel, see themes.ts. */
  theme: Theme;
  /** One sentence, English, shown in the sidebar. */
  description: string;
  style?: LayerStyle;
  /** Hex colour; picked from the category palette when omitted. */
  color?: string;
  /** Short note on what the value means, e.g. "magnitude" or "€/kWh". */
  unit?: string;
  license?: string;
  /** How often the upstream data changes; set it for reference lists (`static`) and for sources that update daily. */
  cadence?: Cadence;
  collect(ctx: SourceContext): Promise<GeoFeature[]>;
}

export function defineSource(def: SourceDef): SourceDef {
  return def;
}

export function isNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** Parses numbers like "12,5", " 3.4 ", 7. Returns undefined for anything else. */
export function num(v: unknown): number | undefined {
  if (isNum(v)) return v;
  if (typeof v !== "string") return undefined;
  const s = v.trim().replace(",", ".");
  if (s === "") return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function validLonLat(lon: unknown, lat: unknown): [number, number] | undefined {
  const x = num(lon);
  const y = num(lat);
  if (x === undefined || y === undefined) return undefined;
  if (x < -180 || x > 180 || y < -90 || y > 90) return undefined;
  if (x === 0 && y === 0) return undefined;
  return [x, y];
}

/** Point feature; returns undefined when the coordinates are invalid. */
export function point(lon: unknown, lat: unknown, props: FeatureProps): GeoFeature | undefined {
  const c = validLonLat(lon, lat);
  if (!c) return undefined;
  return { type: "Feature", geometry: { type: "Point", coordinates: c }, properties: props };
}

/** The address when it can be shown as a live image: browsers load no http images reliably into an https page. */
export function imageUrl(url: unknown): string | undefined {
  return typeof url === "string" && /^https:\/\/[^\s;]+$/i.test(url) ? url : undefined;
}

/** Removes undefined entries (from point()) so sources can `.map(...)` and pass the result straight back. */
export function compact<T>(xs: (T | undefined | null)[]): T[] {
  return xs.filter((x): x is T => x != null);
}

/** Picks primitive fields from a record for the popup, skipping empty and very long values. */
export function pick(obj: Record<string, unknown>, keys: string[]): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || v === null || v === "") continue;
    if (typeof v === "string") out[k] = v.length > 200 ? `${v.slice(0, 197)}…` : v;
    else if (typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}
