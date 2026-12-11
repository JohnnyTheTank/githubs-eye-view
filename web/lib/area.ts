/**
 * The area of the Area filter (docs/features/area-filter.md, ADR 0037): a rectangle in degrees, and what lies in it.
 * Shared by the web app and the tests: no DOM or MapLibre.
 */
import type { Feature } from "./mapdata.ts";

/** West, south, east, north in degrees. West is greater than east when the area crosses the antimeridian. */
export interface Area {
  w: number;
  s: number;
  e: number;
  n: number;
}

/** Whether a longitude lies between west and east, also across the antimeridian. */
function withinLon(lon: number, a: Area): boolean {
  return a.w <= a.e ? lon >= a.w && lon <= a.e : lon >= a.w || lon <= a.e;
}

export function inArea(lon: number, lat: number, a: Area): boolean {
  return lat >= a.s && lat <= a.n && withinLon(lon, a);
}

/** Whether a bounding box (which never crosses the antimeridian) overlaps the area. */
export function overlaps(box: Area, a: Area): boolean {
  if (box.n < a.s || box.s > a.n) return false;
  if (a.w <= a.e) return box.e >= a.w && box.w <= a.e;
  // The area is two spans: [w, 180] and [-180, e].
  return box.e >= a.w || box.w <= a.e;
}

/** The bounding box of any nesting of positions. */
export function boxOf(coordinates: unknown): Area | undefined {
  const box = { w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
  const walk = (c: unknown) => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number") {
      const [lon, lat] = c as number[];
      box.w = Math.min(box.w, lon);
      box.e = Math.max(box.e, lon);
      box.s = Math.min(box.s, lat);
      box.n = Math.max(box.n, lat);
    } else for (const x of c) walk(x);
  };
  walk(coordinates);
  return box.w <= box.e ? box : undefined;
}

/** Points count when they lie inside; lines and areas when their extent overlaps the area. */
export function featureInArea(f: Feature, a: Area): boolean {
  const { type, coordinates } = f.geometry;
  if (type === "Point") return inArea(coordinates[0], coordinates[1], a);
  const box = boxOf(coordinates);
  return !!box && overlaps(box, a);
}

export function filterToArea<T extends { features: Feature[] }>(fc: T, a: Area): T {
  return { ...fc, features: fc.features.filter((f) => featureInArea(f, a)) };
}

const round = (x: number) => Math.round(x * 10_000) / 10_000;

/** The area as the URL writes it: `w,s,e,n`, four decimals (about 10 m). */
export function areaParam(a: Area): string {
  return `area=${[a.w, a.s, a.e, a.n].map(round).join(",")}`;
}

/** The area a link names, or undefined when it names none or a broken one. */
export function areaIn(params: URLSearchParams): Area | undefined {
  const parts = (params.get("area") ?? "").split(",");
  if (parts.length !== 4 || parts.some((p) => p.trim() === "")) return undefined;
  const [w, s, e, n] = parts.map(Number);
  const lon = (x: number) => Number.isFinite(x) && x >= -180 && x <= 180;
  const lat = (x: number) => Number.isFinite(x) && x >= -90 && x <= 90;
  if (!lon(w) || !lon(e) || !lat(s) || !lat(n) || s > n) return undefined;
  return { w, s, e, n };
}
