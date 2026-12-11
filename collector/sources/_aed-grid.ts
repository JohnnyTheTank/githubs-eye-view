import { type GeoFeature, point } from "../lib/define.ts";

export interface Aed {
  lon: number;
  lat: number;
  place?: string;
  allDay: boolean;
}

/**
 * Registers list thousands of defibrillators, so they are counted per square (0.01°, about 1 km, unless the
 * area is a whole country with many devices): one dot at the mean position of the devices in the square.
 */
export function aedGrid(aeds: Aed[], area: string, size = 0.01): GeoFeature[] {
  const cells = new Map<string, Aed[]>();
  for (const a of aeds) {
    if (!Number.isFinite(a.lon) || !Number.isFinite(a.lat) || (a.lon === 0 && a.lat === 0)) continue;
    const key = `${Math.floor(a.lat / size)},${Math.floor(a.lon / size)}`;
    const cell = cells.get(key);
    if (cell) cell.push(a);
    else cells.set(key, [a]);
  }
  const out: GeoFeature[] = [];
  for (const cell of cells.values()) {
    const places = [...new Set(cell.map((a) => a.place?.trim()).filter(Boolean))] as string[];
    const n = cell.length;
    const f = point(cell.reduce((s, a) => s + a.lon, 0) / n, cell.reduce((s, a) => s + a.lat, 0) / n, {
      title: n === 1 ? (places[0] ?? `Defibrillator in ${area}`) : `${n} defibrillators in ${area}`,
      value: n,
      label: n === 1 ? "1 defibrillator" : `${n} defibrillators`,
      extra: {
        defibrillators: n,
        reachable_around_the_clock: cell.filter((a) => a.allDay).length,
        places: places.length ? places.slice(0, 5).join(", ") : null,
      },
    });
    if (f) out.push(f);
  }
  return out;
}
