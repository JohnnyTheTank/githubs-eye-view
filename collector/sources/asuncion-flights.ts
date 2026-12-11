import { defineSource } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

const DAYS = 7;

export default defineSource({
  id: "asuncion-flights",
  name: "Flights at Asunción airport",
  repo: "roogpy/asu-tablero",
  category: "transport",
  theme: "flights",
  description: "Cities with a flight to or from Asunción, Paraguay, in the past week, with delays and cancellations.",
  unit: "flights in the week",
  style: "line",
  color: "#ff7847",
  license: "unspecified",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "data/index.json"));
    if (!Array.isArray(index.days)) throw new Error("index.json: no days");
    const days = index.days.filter((d: any) => Date.now() - Date.parse(d.date) < (DAYS + 1) * 86_400_000);
    if (!days.length) throw new Error("no flight board in the past week");
    const flights: BoardFlight[] = [];
    for (const day of days) {
      const d = await ctx.json(ctx.raw(this.repo, "main", `data/${day.file}`));
      for (const f of [...(d.departures ?? []), ...(d.arrivals ?? [])]) {
        const a = ctx.gaz.airport(f.other?.iata);
        const departure = f.direction === "departure";
        flights.push({
          place: a?.city || a?.name || "",
          to: a ? [a.lon, a.lat] : undefined,
          airline: f.airline?.name,
          departure,
          delayMin: typeof f.asu?.delay_minutes === "number" ? f.asu.delay_minutes : undefined,
          cancelled: f.status === "cancelled",
        });
      }
    }
    const home = ctx.gaz.airport("ASU");
    if (!home) throw new Error("gazetteer: ASU missing");
    return boardRoutes({ name: "Asunción", at: [home.lon, home.lat] }, flights, index.latest);
  },
});
