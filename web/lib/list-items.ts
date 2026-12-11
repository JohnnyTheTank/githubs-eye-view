/**
 * What the List view shows (docs/features/list-view.md, ADR 0051): the features of one layer that lie in the visible
 * part of the map, nearest to its centre first. Works on the compact map file the layer was drawn from (ADR 0015).
 * Shared by the web app and the tests: no DOM or MapLibre.
 */
import { type Area, inArea, overlaps } from "./area.ts";
import type { MapFile } from "./mapdata.ts";

const SCALE = 10_000;
const EARTH_KM = 6371;

/** One feature in view: its index into the detail chunks, the place to fly to and how far that is from the centre. */
export interface Spot {
  index: number;
  lon: number;
  lat: number;
  km: number;
}

/** What counts as in view. */
export interface View {
  /** The centre of the map, `[lon, lat]`. */
  centre: [number, number];
  /** The visible part of the map as a rectangle. Without one (the globe is too far out for it), `radiusKm` decides. */
  area?: Area;
  /** How far from the centre things still count when there is no `area`. */
  radiusKm: number;
  /** Further limits, such as the Area filter that is on: what lies outside is not drawn, so it is not listed. */
  within?: Area;
  /** Only what is new since yesterday. */
  onlyNew?: boolean;
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Visits the vertices of delta-encoded parts, in degrees. */
function walk(deltas: number[], see: (lon: number, lat: number) => void) {
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < deltas.length; i += 2) {
    x += deltas[i];
    y += deltas[i + 1];
    see(x / SCALE, y / SCALE);
  }
}

/**
 * The features of a layer that are in view, nearest first, and how many there are in all. At most `limit` come back.
 * A line or an area counts when its extent reaches into the view (like the Area filter); the place to fly to is its
 * vertex nearest to the centre.
 */
export function inView(file: MapFile, view: View, limit: number): { total: number; spots: Spot[] } {
  const fresh = view.onlyNew ? new Set(file.new) : undefined;
  const found: Spot[] = [];
  const consider = (index: number, vertices: (see: (lon: number, lat: number) => void) => void) => {
    if (fresh && !fresh.has(index)) return;
    const nearest: { spot?: Spot } = {};
    const box = { w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
    vertices((lon, lat) => {
      box.w = Math.min(box.w, lon);
      box.e = Math.max(box.e, lon);
      box.s = Math.min(box.s, lat);
      box.n = Math.max(box.n, lat);
      const km = distanceKm(view.centre, [lon, lat]);
      if (!nearest.spot || km < nearest.spot.km) nearest.spot = { index, lon, lat, km };
    });
    const { spot } = nearest;
    if (!spot) return;
    if (view.within && !overlaps(box, view.within)) return;
    if (view.area ? !overlaps(box, view.area) : spot.km > view.radiusKm) return;
    found.push(spot);
  };

  const points = file.pt;
  if (points) {
    const { c, i } = points;
    for (let k = 0; k * 2 < c.length; k++) {
      const index = i ? i[k] : k;
      if (fresh && !fresh.has(index)) continue;
      const lon = c[k * 2] / SCALE;
      const lat = c[k * 2 + 1] / SCALE;
      // A point is either in or out: no need to build a box.
      if (view.within && !inArea(lon, lat, view.within)) continue;
      if (view.area && !inArea(lon, lat, view.area)) continue;
      const km = distanceKm(view.centre, [lon, lat]);
      if (!view.area && km > view.radiusKm) continue;
      found.push({ index, lon, lat, km });
    }
  }
  for (const [index, , parts] of file.ln ?? [])
    consider(index, (see) => {
      for (const part of parts) walk(part, see);
    });
  for (const [index, , polys] of file.pg ?? []) {
    consider(index, (see) => {
      for (const rings of polys) for (const ring of rings) walk(ring, see);
    });
  }
  found.sort((a, b) => a.km - b.km || a.index - b.index);
  return { total: found.length, spots: found.slice(0, limit) };
}

/** "850 m", "12 km", "1,240 km": the distance as the list writes it, in the language `fmt` writes numbers in. */
export function distanceText(km: number, fmt: (n: number, options: Intl.NumberFormatOptions) => string): string {
  if (km < 1) return fmt(Math.round(km * 100) * 10, { style: "unit", unit: "meter", unitDisplay: "short" });
  const digits = km < 10 ? 1 : 0;
  return fmt(km, { style: "unit", unit: "kilometer", unitDisplay: "short", maximumFractionDigits: digits });
}
