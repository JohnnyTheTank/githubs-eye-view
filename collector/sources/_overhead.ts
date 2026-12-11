/** Reader for GumDropSoftware/overhead-routes: where airline flight numbers flew in the past 7 days. */
import { parseCsv } from "../lib/csv.ts";
import type { GeoFeature, SourceContext } from "../lib/define.ts";
import { num } from "../lib/define.ts";
import { arcGeometry, distanceKm, tally } from "./_air-space.ts";

export const OVERHEAD_REPO = "GumDropSoftware/overhead-routes";

interface Field {
  code: string;
  name: string;
  city: string;
  cc: string;
  at: [number, number];
}

export interface Pair {
  a: Field;
  b: Field;
  km: number;
  /** Flights seen in the 7 days. */
  flights: number;
  airlines: [string, number][];
}

/** Unordered airport pairs flown by the given airlines (ICAO code → name). */
export async function airlinePairs(ctx: SourceContext, airlines: Record<string, string>) {
  const url = (p: string) => ctx.raw(OVERHEAD_REPO, "main", p);
  const latest = await ctx.json<{ date: string }>(url("latest.json"));
  const fields = new Map<string, Field>();
  for (const line of (await ctx.text(url("airports.tsv"))).split("\n")) {
    const [, code, , lat, lon, name, city, cc] = line.split("\t");
    const y = num(lat);
    const x = num(lon);
    if (code && x !== undefined && y !== undefined) fields.set(code, { code, name, city, cc, at: [x, y] });
  }
  if (!fields.size) throw new Error("airports.tsv: no airports parsed");

  const files = await Promise.all(
    Object.keys(airlines).map(async (icao) => {
      try {
        return { icao, rows: parseCsv(await ctx.text(url(`routes/${icao[0]}/${icao}.csv`)), ",") };
      } catch (e) {
        // An airline that was not heard this week has no file.
        if (e instanceof Error && e.message.startsWith("HTTP 404")) return { icao, rows: [] };
        throw e;
      }
    }),
  );
  const pairs = new Map<string, { a: Field; b: Field; flights: number; by: string[] }>();
  for (const { icao, rows } of files) {
    for (const r of rows) {
      const a = fields.get(r.origin);
      const b = fields.get(r.destination);
      const days = num(r.days_seen);
      if (!a || !b || a === b || !days) continue;
      const [p, q] = a.code < b.code ? [a, b] : [b, a];
      const key = `${p.code}-${q.code}`;
      const e = pairs.get(key) ?? { a: p, b: q, flights: 0, by: [] };
      e.flights += days;
      for (let i = 0; i < days; i++) e.by.push(airlines[icao]);
      pairs.set(key, e);
    }
  }
  if (!pairs.size) throw new Error("overhead-routes: no routes found");
  const list: Pair[] = [...pairs.values()].map((e) => ({
    a: e.a,
    b: e.b,
    flights: e.flights,
    km: distanceKm(e.a.at, e.b.at),
    airlines: tally(e.by),
  }));
  return { date: latest.date, pairs: list };
}

export function pairFeature(p: Pair, date: string, value: number, label: string): GeoFeature {
  return {
    type: "Feature",
    geometry: arcGeometry(p.a.at, p.b.at),
    properties: {
      title: `${p.a.city || p.a.name} – ${p.b.city || p.b.name}`,
      value,
      label,
      time: date,
      extra: {
        airports: `${p.a.code} – ${p.b.code}`,
        airlines: p.airlines
          .slice(0, 6)
          .map(([n]) => n)
          .join(", "),
        flights_in_week: p.flights,
        distance_km: Math.round(p.km),
      },
    },
  };
}
