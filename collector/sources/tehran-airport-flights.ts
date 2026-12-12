import { parseCsv } from "../lib/csv.ts";
import { defineSource } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

const DAYS = 7;
const CSV = "https://github.com/erfnzdeh/ika-archive/releases/latest/download/flights.csv";

export default defineSource({
  id: "tehran-airport-flights",
  name: "Flights at Tehran international airport",
  repo: "erfnzdeh/ika-archive",
  category: "transport",
  theme: "flights",
  description:
    "Cities with a flight to or from Tehran Imam Khomeini airport in the past week, from the airport's flight board.",
  unit: "flights in the week",
  style: "line",
  color: "#00e0c7",
  license: "Flight data published by Imam Khomeini Airport City Company (IKAC); code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(CSV), ",");
    if (!rows.length || !("airport_en" in rows[0])) throw new Error("unexpected ika-archive CSV");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const recent = rows.filter((r) => r.date >= since);
    const flights: BoardFlight[] = recent.map((r) => {
      const city = ctx.gaz.city(r.airport_en);
      const delay =
        r.actual && r.scheduled ? Math.round((Date.parse(r.actual) - Date.parse(r.scheduled)) / 60_000) : NaN;
      return {
        place: r.airport_en,
        to: city ? [city.lon, city.lat] : undefined,
        airline: r.airline_en,
        departure: r.direction === "departures",
        delayMin: Number.isFinite(delay) ? delay : undefined,
        cancelled: /cancel/i.test(r.dispatch_status_en ?? ""),
      };
    });
    const latest = recent
      .map((r) => r.date)
      .sort()
      .at(-1);
    return boardRoutes({ name: "Tehran", at: [51.1522, 35.4161] }, flights, latest ?? since);
  },
});
