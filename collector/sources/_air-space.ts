/** Shared geometry helpers for the air and space sources. */
import type { GeoFeature } from "../lib/define.ts";

type LonLat = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in km. */
export function distanceKm(a: LonLat, b: LonLat): number {
  const h =
    Math.sin(rad(b[1] - a[1]) / 2) ** 2 +
    Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Cuts a path where it crosses the antimeridian, interpolating the latitude on ±180°. */
export function lineGeometry(path: LonLat[]): GeoFeature["geometry"] {
  const parts: LonLat[][] = [[path[0]]];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1];
    const [x1, y1] = path[i];
    const part = parts[parts.length - 1];
    if (Math.abs(x1 - x0) > 180) {
      const edge = x0 > 0 ? 180 : -180;
      const unwrapped = x1 + (x0 > 0 ? 360 : -360);
      const f = unwrapped === x0 ? 0 : (edge - x0) / (unwrapped - x0);
      const y = y0 + f * (y1 - y0);
      part.push([edge, y]);
      parts.push([[-edge, y], path[i]]);
    } else part.push(path[i]);
  }
  const kept = parts.filter((p) => p.length > 1);
  return kept.length === 1
    ? { type: "LineString", coordinates: kept[0] }
    : { type: "MultiLineString", coordinates: kept };
}

/** Great-circle path between two points; short hops get fewer vertices. */
export function arcGeometry(a: LonLat, b: LonLat): GeoFeature["geometry"] {
  const d = distanceKm(a, b) / 6371;
  const n = Math.max(2, Math.min(24, Math.ceil(d * 12)));
  const [l1, p1, l2, p2] = [rad(a[0]), rad(a[1]), rad(b[0]), rad(b[1])];
  const path: LonLat[] = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    if (d < 1e-6) {
      path.push(i === 0 ? a : b);
      continue;
    }
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    path.push([deg(Math.atan2(y, x)), deg(Math.atan2(z, Math.hypot(x, y)))]);
  }
  return lineGeometry(path);
}

/** Polygon ring approximating a circle on the globe. */
export function circleRing(lon: number, lat: number, radiusKm: number, steps = 32): LonLat[] {
  const d = radiusKm / 6371;
  const p1 = rad(lat);
  const ring: LonLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const brg = (2 * Math.PI * (i % steps)) / steps;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(brg));
    const l2 =
      rad(lon) + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    // Not wrapped to ±180 so a ring across the antimeridian stays one piece.
    ring.push([deg(l2), deg(p2)]);
  }
  return ring;
}

/** Keeps a ring continuous when it crosses the antimeridian (longitudes may then exceed ±180°). */
export function unwrapRing(ring: LonLat[]): LonLat[] {
  const out: LonLat[] = [];
  for (const [x, y] of ring) {
    let lon = x;
    const prev = out.length ? out[out.length - 1][0] : x;
    while (lon - prev > 180) lon -= 360;
    while (prev - lon > 180) lon += 360;
    out.push([lon, y]);
  }
  const [first, last] = [out[0], out[out.length - 1]];
  if (first && (first[0] !== last[0] || first[1] !== last[1])) out.push([...first]);
  return out;
}

/** "N151800", "E1101100", "S0652": hemisphere followed by (d)ddmm[ss]. */
function dms(hemi: string, digits: string): number {
  const degLen = hemi === "N" || hemi === "S" ? 2 : 3;
  const d = Number(digits.slice(0, degLen));
  const m = Number(digits.slice(degLen, degLen + 2) || 0);
  const s = Number(digits.slice(degLen + 2) || 0);
  return (hemi === "S" || hemi === "W" ? -1 : 1) * (d + m / 60 + s / 3600);
}

/** All "N3643E09707" style pairs in a string, as [lon, lat]. */
export function notamCoords(text: string): LonLat[] {
  return [...text.matchAll(/([NS])(\d{4}(?:\d{2})?)([EW])(\d{5}(?:\d{2})?)/g)].map((m) => [
    dms(m[3], m[4]),
    dms(m[1], m[2]),
  ]);
}

export interface QLine {
  fir: string;
  code: string;
  lon: number;
  lat: number;
  radiusKm: number;
}

/** The ICAO NOTAM "Q)" line: FIR, Q-code, centre and radius (nautical miles). */
export function parseQLine(text: string): QLine | undefined {
  const m = text.match(
    /Q\)\s*([A-Z]{4})\s*\/\s*(Q[A-Z]{4})\s*\/[^/]*\/[^/]*\/[^/]*\/\s*\d{3}\s*\/\s*\d{3}\s*\/\s*(\d{4})([NS])(\d{5})([EW])(\d{3})/,
  );
  if (!m) return undefined;
  return {
    fir: m[1],
    code: m[2],
    lat: dms(m[4], m[3]),
    lon: dms(m[6], m[5]),
    radiusKm: Number(m[7]) * 1.852,
  };
}

/** NOTAM time "2612111300" (YYMMDDHHmm, UTC) → Date. */
export function notamTime(s: string | undefined): Date | undefined {
  const m = s?.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/);
  if (!m) return undefined;
  const t = new Date(Date.UTC(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])));
  return Number.isNaN(t.getTime()) ? undefined : t;
}

/** Removes contact details that British and other NOTAMs often end with. */
export function scrubContacts(text: string): string {
  return (
    text
      .replace(/\s+/g, " ")
      .replace(/\b(FOR (FURTHER |MORE )?INFO|CONTACT|TEL|PHONE|EMAIL)\b.*$/i, "")
      .replace(/\S+@\S+/g, "")
      // Phone numbers: international or with a leading 0. Plain digit runs are times and coordinates.
      .replace(/\+\d[\d ()-]{7,}\d|\b0\d{2,4}[ -]?\d{3}[ -]?\d{3,4}\b/g, "")
      .trim()
  );
}

/** Short subject of a NOTAM Q-code (letters 2 and 3). */
export function qSubject(code: string): string {
  const s = code.slice(1, 3);
  const NAMES: Record<string, string> = {
    RA: "Airspace reservation",
    RD: "Danger area",
    RM: "Military operating area",
    RO: "Overflight restriction",
    RP: "Prohibited area",
    RR: "Restricted area",
    RT: "Temporary restricted area",
    WA: "Air display",
    WB: "Aerobatics",
    WC: "Captive balloon or kite",
    WD: "Demolition of explosives",
    WE: "Military exercise",
    WF: "Air refuelling",
    WG: "Glider flying",
    WH: "Blasting",
    WJ: "Banner towing",
    WL: "Ascent of free balloon",
    WM: "Missile, gun or rocket firing",
    WP: "Parachute jumping",
    WR: "Radioactive or toxic material",
    WS: "Burning or blowing gas",
    WT: "Mass movement of aircraft",
    WU: "Unmanned aircraft (drones)",
    WV: "Formation flight",
    WW: "Volcanic activity",
    WY: "Aerial survey",
    WZ: "Model flying",
    AF: "Flight information region",
    AR: "ATS route",
    OB: "Obstacle",
    OL: "Obstacle lights",
    FA: "Aerodrome",
    LP: "Laser activity",
  };
  return NAMES[s] ?? (s.startsWith("R") ? "Airspace restriction" : s.startsWith("W") ? "Navigation warning" : "Notice");
}

/** Count per key, most frequent first. */
export function tally(items: Iterable<string>): [string, number][] {
  const m = new Map<string, number>();
  for (const i of items) m.set(i, (m.get(i) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** Reduces a dense ring (circles often come with 100+ vertices) to at most about `max` vertices. */
export function thinRing(ring: LonLat[], max = 40): LonLat[] {
  if (ring.length <= max) return ring;
  const step = Math.ceil(ring.length / max);
  const out = ring.filter((_, i) => i % step === 0);
  const last = ring[ring.length - 1];
  const end = out[out.length - 1];
  if (end[0] !== last[0] || end[1] !== last[1]) out.push(last);
  return out;
}

/** Centre and largest distance from it, to judge whether an area is visible on a globe. */
export function extent(ring: LonLat[]): { lon: number; lat: number; radiusKm: number } {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const lon = (Math.min(...xs) + Math.max(...xs)) / 2;
  const lat = (Math.min(...ys) + Math.max(...ys)) / 2;
  const radiusKm = Math.max(...ring.map((p) => distanceKm([lon, lat], p)));
  return { lon, lat, radiusKm };
}

/** Areas under this radius become a dot: as a polygon they would be invisible. */
export const DOT_KM = 8;

/** A polygon, or a dot when the area is too small to see. */
export function areaGeometry(ring: LonLat[]): GeoFeature["geometry"] {
  const e = extent(ring);
  return e.radiusKm < DOT_KM
    ? { type: "Point", coordinates: [e.lon, e.lat] }
    : { type: "Polygon", coordinates: [thinRing(ring)] };
}
