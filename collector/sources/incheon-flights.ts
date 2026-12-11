import { defineSource } from "../lib/define.ts";
import { type BoardFlight, boardRoutes } from "./_board.ts";

export default defineSource({
  id: "incheon-flights",
  name: "Flights at Seoul Incheon",
  repo: "sojw/icn-dashboard",
  category: "transport",
  theme: "flights",
  description:
    "Cities linked with Seoul Incheon airport by arrivals and departures in the hours around the last update.",
  unit: "flights",
  style: "line",
  color: "#ff8fab",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "gh-pages", "data-ICN.json"));
    if (!Array.isArray(d.flights)) throw new Error("data-ICN.json: no flights");
    if (Date.now() - d.generatedAt * 1000 > 14 * 86_400_000) throw new Error("departure board is stale");
    const flights: BoardFlight[] = d.flights.map((f: any) => {
      const a = ctx.gaz.airport(f.apt);
      return {
        place: a?.city || a?.name || "",
        to: a ? [a.lon, a.lat] : undefined,
        // IATA airline code at the start of the flight number.
        airline: String(f.no ?? "").slice(0, 2),
        departure: f.dir === "D",
        delayMin: f.est && f.sch ? Math.round((f.est - f.sch) / 60) : undefined,
        cancelled: /CANCEL/.test(f.stc ?? ""),
      };
    });
    const home = ctx.gaz.airport("ICN");
    if (!home) throw new Error("gazetteer: ICN missing");
    const day = new Date(d.generatedAt * 1000).toISOString();
    return boardRoutes({ name: "Incheon", at: [home.lon, home.lat] }, flights, day);
  },
});
