import { defineSource, type GeoFeature, point } from "../lib/define.ts";
import { ADSB_DAY_REPO, type DayFlights, latestDay } from "./_adsb-day.ts";
import { tally } from "./_air-space.ts";

export default defineSource({
  id: "airport-departures",
  name: "Airport departures (yesterday)",
  repo: ADSB_DAY_REPO,
  category: "transport",
  theme: "flights",
  description: "How many airline flights took off from each airport in one day, as seen by ADS-B receivers.",
  unit: "departures",
  color: "#4dd2ff",
  license: "ODbL-1.0",
  async collect(ctx) {
    const d = await latestDay<DayFlights>(ctx, "flights");
    if (d.fields?.[3] !== "dep" || d.fields?.[4] !== "arr") throw new Error("flights: unexpected columns");
    const airports = new Map<string, { to: string[]; types: string[]; arrivals: number }>();
    const get = (code: string) => {
      let a = airports.get(code);
      if (!a) {
        a = { to: [], types: [], arrivals: 0 };
        airports.set(code, a);
      }
      return a;
    };
    for (const [, , type, dep, arr] of d.f) {
      if (!dep) continue;
      const a = get(dep);
      a.to.push(arr);
      if (type) a.types.push(type);
      if (arr) get(arr).arrivals++;
    }
    const out: GeoFeature[] = [];
    for (const [code, a] of [...airports].sort((x, y) => y[1].to.length - x[1].to.length)) {
      const ap = ctx.gaz.airport(code);
      if (!ap || !a.to.length) continue;
      const f = point(ap.lon, ap.lat, {
        title: ap.name,
        value: a.to.length,
        label: `${a.to.length} departures`,
        time: d.day,
        extra: {
          airport: code,
          city: ap.city || null,
          arrivals: a.arrivals,
          destinations: new Set(a.to.filter(Boolean)).size,
          top_destinations: tally(a.to.filter((c) => c && c !== code))
            .slice(0, 5)
            .map(([c, n]) => `${ctx.gaz.airport(c)?.city || c} ${n}`)
            .join(", "),
          top_aircraft: tally(a.types)
            .slice(0, 4)
            .map(([t]) => t)
            .join(", "),
        },
      });
      if (f) out.push(f);
      if (out.length >= 3000) break;
    }
    return out;
  },
});
