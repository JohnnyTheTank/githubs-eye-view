import { defineSource, num, validLonLat } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

const DAYS = 7;
/** Bandaranaike International Airport (CMB). */
const HOME = { name: "Colombo", at: [79.8841, 7.1808] as [number, number] };

export default defineSource({
  id: "colombo-flights",
  name: "Arrivals at Colombo airport",
  repo: "nuuuwan/lk_air_travel",
  category: "transport",
  theme: "flights",
  description: "A city with flights arriving in Colombo, Sri Lanka, in the past week.",
  unit: "flights in the week",
  style: "line",
  color: "#ff7847",
  license: "MIT",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/flights.json"));
    if (!Array.isArray(rows) || !rows.length) throw new Error("flights.json: empty");
    const now = Date.now();
    const flights: BoardFlight[] = [];
    let latest = 0;
    for (const f of rows) {
      const t = (num(f.ut_arrival_time) ?? 0) * 1000;
      if (t < now - DAYS * 86_400_000 || t > now) continue;
      latest = Math.max(latest, t);
      flights.push({
        place: f.airport_name,
        // airport_latlng is [lat, lon].
        to: validLonLat(f.airport_latlng?.[1], f.airport_latlng?.[0]),
        airline: f.airline,
        departure: false,
      });
    }
    if (!flights.length) throw new Error("flights.json: no arrivals in the past week");
    return boardRoutes(HOME, flights, new Date(latest).toISOString()).map((f) => ({
      ...f,
      properties: { ...f.properties, title: f.properties.title.replace("↔", "←") },
    }));
  },
});
