import { defineSource } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

export default defineSource({
  id: "hong-kong-flights",
  name: "Departures from Hong Kong",
  repo: "dsjwong/hkia-delay-predictor",
  category: "transport",
  theme: "flights",
  description: "Where yesterday's departures from Hong Kong airport went, with average delay per destination.",
  unit: "departures",
  style: "line",
  color: "#ff5252",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "web/public/data/departures_yesterday.json"));
    if (!Array.isArray(d.flights)) throw new Error("departures_yesterday.json: no flights");
    if (Date.now() - Date.parse(d.date) > 14 * 86_400_000) throw new Error("departure board is stale");
    const flights: BoardFlight[] = d.flights.map((f: any) => {
      const a = ctx.gaz.airport(f.dest);
      return {
        place: a?.city || a?.name || "",
        to: a ? [a.lon, a.lat] : undefined,
        // Three-letter ICAO airline code.
        airline: f.airline,
        departure: true,
        delayMin: typeof f.delay_min === "number" ? f.delay_min : undefined,
        cancelled: f.status === "cancelled",
      };
    });
    const home = ctx.gaz.airport("HKG");
    if (!home) throw new Error("gazetteer: HKG missing");
    return boardRoutes({ name: "Hong Kong", at: [home.lon, home.lat] }, flights, d.date);
  },
});
