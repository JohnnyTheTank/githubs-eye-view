import { defineSource } from "../lib/define.ts";
import { aedGrid } from "./_aed-grid.ts";

export default defineSource({
  id: "hong-kong-defibrillators",
  name: "Defibrillators in Hong Kong",
  repo: "Cyruschu430/hk-city-monitor",
  category: "society",
  theme: "health",
  description:
    "Public defibrillators (AEDs) listed by the Fire Services in a roughly one-kilometre square of Hong Kong.",
  unit: "defibrillators",
  color: "#80ff72",
  license:
    "Hong Kong Government open data (attribution required), source: Fire Services Department of the HKSAR via data.gov.hk; code AGPL-3.0",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "master", "data/aed.json"));
    if (!Array.isArray(fc?.features) || fc.features.length < 500) throw new Error("aed.json: unexpected shape");
    return aedGrid(
      fc.features.map((f: any) => ({
        lon: f.geometry?.coordinates?.[0],
        lat: f.geometry?.coordinates?.[1],
        place: f.properties?.n,
        allDay: false,
      })),
      "Hong Kong",
    );
  },
});
