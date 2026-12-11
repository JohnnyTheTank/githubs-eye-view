/** Condenses thousands of filling stations into one dot per grid cell with the median price. */
import { compact, type GeoFeature, point } from "../lib/define.ts";

export interface StationPrice {
  lon: number;
  lat: number;
  price: number;
  town: string;
  /** ISO time of the price report. */
  time: string;
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function priceGrid(
  stations: StationPrice[],
  cellDeg: number,
  label: (median: number) => string,
  url: string,
  round: (x: number) => number,
): GeoFeature[] {
  const cells = new Map<string, StationPrice[]>();
  for (const s of stations) {
    const key = `${Math.floor(s.lon / cellDeg)}|${Math.floor(s.lat / cellDeg)}`;
    const list = cells.get(key) ?? [];
    list.push(s);
    cells.set(key, list);
  }
  return compact(
    [...cells].map(([cell, list]) => {
      const towns = new Map<string, number>();
      for (const s of list) towns.set(s.town, (towns.get(s.town) ?? 0) + 1);
      const town = [...towns].sort((a, b) => b[1] - a[1])[0][0];
      const mid = round(median(list.map((s) => s.price)));
      const mean = (k: "lon" | "lat") => Math.round((list.reduce((n, s) => n + s[k], 0) / list.length) * 1e4) / 1e4;
      return point(mean("lon"), mean("lat"), {
        // The dot and its name move with the stations that report; the cell stays.
        key: cell,
        title: list.length === 1 ? town : `${town} area`,
        value: mid,
        label: label(mid),
        time: list
          .map((s) => s.time)
          .sort()
          .at(-1),
        url,
        extra: {
          stations: list.length,
          cheapest: round(Math.min(...list.map((s) => s.price))),
          dearest: round(Math.max(...list.map((s) => s.price))),
        },
      });
    }),
  );
}
