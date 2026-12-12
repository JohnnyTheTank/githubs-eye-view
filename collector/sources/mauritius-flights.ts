import { defineSource, validLonLat } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

const DAYS = 7;

export default defineSource({
  id: "mauritius-flights",
  name: "Flights at Mauritius airport",
  repo: "MrSunshyne/mauritius-dataset-flights",
  category: "transport",
  theme: "flights",
  description: "Cities with a flight to or from Mauritius in the past week, from the airport's own flight board.",
  unit: "flights in the week",
  style: "line",
  color: "#ffe14d",
  license: "Flight data belongs to the airport, republished from its public board; code MIT",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "data/days/index.json"));
    if (!Array.isArray(index.days)) throw new Error("index.json: no days");
    const now = Date.now();
    const days = index.days.filter((d: any) => {
      const age = now - Date.parse(d.date);
      return age >= 0 && age < DAYS * 86_400_000;
    });
    if (!days.length) throw new Error("no flight board in the past week");
    const flights: BoardFlight[] = [];
    for (const day of days) {
      const d = await ctx.json(ctx.raw(this.repo, "main", `data/${day.file}`));
      for (const f of d.flights ?? []) {
        const c = validLonLat(f.airport?.lon, f.airport?.lat);
        const delay =
          f.actual && f.scheduled ? Math.round((Date.parse(f.actual) - Date.parse(f.scheduled)) / 60_000) : undefined;
        flights.push({
          place: f.airport?.name ?? f.city,
          to: c,
          airline: f.airline,
          departure: f.kind === "departure",
          delayMin: Number.isFinite(delay) ? delay : undefined,
          cancelled: f.status === "cancelled",
        });
      }
    }
    // Sir Seewoosagur Ramgoolam International Airport.
    return boardRoutes({ name: "Mauritius", at: [57.6836, -20.4302] }, flights, days.at(-1).date);
  },
});
