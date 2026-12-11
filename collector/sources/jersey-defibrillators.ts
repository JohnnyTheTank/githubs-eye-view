import { parseCsv } from "../lib/csv.ts";
import { defineSource } from "../lib/define.ts";
import { aedGrid } from "./_aed-grid.ts";

export default defineSource({
  id: "jersey-defibrillators",
  name: "Defibrillators in Jersey",
  repo: "glitchjsy/opendata-downloads",
  category: "society",
  theme: "health",
  description: "Public defibrillators (AEDs) in a roughly one-kilometre square of the island of Jersey.",
  unit: "defibrillators",
  color: "#9ef01a",
  license: "unspecified",
  cadence: "static",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/defibrillators/defibrillators.csv")));
    if (rows.length < 20 || !("latitude" in rows[0]) || !("location" in rows[0]))
      throw new Error("defibrillators.csv: unexpected columns");
    const features = aedGrid(
      rows.map((r) => ({ lon: Number(r.longitude), lat: Number(r.latitude), place: r.location, allDay: false })),
      "Jersey",
    );
    // The list does not say which devices can be reached at night, so no count of zero is shown for that.
    for (const f of features) delete f.properties.extra?.reachable_around_the_clock;
    return features;
  },
});
