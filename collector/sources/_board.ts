/** Turns an airport's flight board into one line per connected city. */
import type { GeoFeature } from "../lib/define.ts";
import { arcGeometry, distanceKm, tally } from "./_air-space.ts";

export interface BoardFlight {
  /** The other end of the flight. */
  place: string;
  to: [number, number] | undefined;
  airline?: string;
  departure: boolean;
  delayMin?: number;
  cancelled?: boolean;
}

export function boardRoutes(
  home: { name: string; at: [number, number] },
  flights: BoardFlight[],
  period: string,
): GeoFeature[] {
  const places = new Map<string, BoardFlight[]>();
  for (const f of flights) {
    if (!f.to || !f.place) continue;
    const list = places.get(f.place) ?? [];
    list.push(f);
    places.set(f.place, list);
  }
  const out: GeoFeature[] = [];
  for (const [place, list] of places) {
    const to = list[0].to as [number, number];
    const km = distanceKm(home.at, to);
    if (km < 20) continue;
    const delays = list.map((f) => f.delayMin).filter((d): d is number => d !== undefined);
    out.push({
      type: "Feature",
      geometry: arcGeometry(home.at, to),
      properties: {
        title: `${home.name} ${list.every((f) => f.departure) ? "→" : "↔"} ${place}`,
        value: list.length,
        label: `${list.length} flight${list.length === 1 ? "" : "s"}`,
        time: period,
        extra: {
          departures: list.filter((f) => f.departure).length,
          arrivals: list.filter((f) => !f.departure).length,
          airlines: tally(list.map((f) => f.airline ?? ""))
            .map(([a]) => a)
            .filter(Boolean)
            .slice(0, 5)
            .join(", "),
          cancelled: list.filter((f) => f.cancelled).length,
          avg_delay_min: delays.length
            ? Math.round(delays.reduce((s, d) => s + Math.max(0, d), 0) / delays.length)
            : null,
          distance_km: Math.round(km),
        },
      },
    });
  }
  if (!out.length) throw new Error(`${home.name}: no routes on the flight board`);
  return out;
}
