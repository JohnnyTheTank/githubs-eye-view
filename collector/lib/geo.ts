/** Web Mercator (EPSG:3857) metres → [lon, lat]. */
export function mercatorToLonLat(x: number, y: number): [number, number] {
  const R = 6378137;
  const lon = (x / R) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI);
  return [lon, lat];
}

/**
 * Decodes packed degree-minute numbers like -2319 → -23.3167 (23°19').
 * Used by the iceberg data, where 6512 means 65°12'.
 */
export function packedDegMin(v: number): number {
  const sign = v < 0 ? -1 : 1;
  const a = Math.abs(v);
  const deg = Math.floor(a / 100);
  const min = a - deg * 100;
  return sign * (deg + min / 60);
}

/**
 * Parses strings like "65°12'S", "23 19 W", "65 12.5S", "-23.5".
 * Returns undefined when nothing sensible is found.
 */
export function parseDegMinString(s: string): number | undefined {
  const t = s.trim().toUpperCase();
  const hemi = /[SW]/.test(t) ? -1 : 1;
  const parts = t.match(/-?\d+(?:\.\d+)?/g)?.map(Number);
  if (!parts || parts.length === 0) return undefined;
  const [d, m = 0, sec = 0] = parts;
  const sign = d < 0 ? -1 : hemi;
  return sign * (Math.abs(d) + m / 60 + sec / 3600);
}

/** Google encoded polyline → [lon, lat][] */
export function decodePolyline(str: string, precision = 5): [number, number][] {
  const factor = 10 ** precision;
  const out: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let b: number;
      do {
        b = str.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    out.push([lng / factor, lat / factor]);
  }
  return out;
}

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

/** Geohash → centre [lon, lat]. */
export function geohashCenter(hash: string): [number, number] {
  let even = true;
  const lat: [number, number] = [-90, 90];
  const lon: [number, number] = [-180, 180];
  for (const ch of hash.toLowerCase()) {
    const cd = BASE32.indexOf(ch);
    if (cd < 0) break;
    for (let mask = 16; mask >= 1; mask >>= 1) {
      const range = even ? lon : lat;
      const mid = (range[0] + range[1]) / 2;
      if (cd & mask) range[0] = mid;
      else range[1] = mid;
      even = !even;
    }
  }
  return [(lon[0] + lon[1]) / 2, (lat[0] + lat[1]) / 2];
}

/** Rough centroid of a ring/polygon: mean of the outer ring's vertices. Good enough for markers. */
export function ringCentroid(ring: [number, number][]): [number, number] {
  let x = 0;
  let y = 0;
  for (const [a, b] of ring) {
    x += a;
    y += b;
  }
  return [x / ring.length, y / ring.length];
}

/** Rounds every coordinate in a geometry to `digits` decimals (mutates). */
export function roundCoords(coords: unknown, digits = 4): unknown {
  const f = 10 ** digits;
  if (typeof coords === "number") return Math.round(coords * f) / f;
  if (Array.isArray(coords)) return coords.map((c) => roundCoords(c, digits));
  return coords;
}

/** FNV-1a with a final mix: the same number for the same text in every run, spread evenly. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * At most `max` items, chosen by a hash of their keys, in list order. One item more or less in the list changes at most
 * one choice, so a daily sample keeps naming the same things (ADR 0032).
 */
export function sampleByKey<T>(list: T[], max: number, keyOf: (item: T) => string): T[] {
  if (list.length <= max) return list;
  const byHash = list.map((item) => ({ item, at: hash(keyOf(item)) })).sort((a, b) => a.at - b.at);
  const chosen = new Set(byHash.slice(0, max).map((x) => x.item));
  return list.filter((item) => chosen.has(item));
}

/** At most `max` items, taken at even steps through the list (ADR 0024). */
export function sample<T>(list: T[], max: number): T[] {
  if (list.length <= max) return list;
  return Array.from({ length: max }, (_, i) => list[Math.floor((i * list.length) / max)]);
}
