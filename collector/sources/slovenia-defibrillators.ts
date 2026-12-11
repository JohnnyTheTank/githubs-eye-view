import { parseCsv } from "../lib/csv.ts";
import { defineSource } from "../lib/define.ts";
import { aedGrid } from "./_aed-grid.ts";

export default defineSource({
  id: "slovenia-defibrillators",
  name: "Defibrillators in Slovenia",
  repo: "sledilnik/aed-data",
  category: "society",
  theme: "health",
  description: "Defibrillators (AEDs) mapped in OpenStreetMap in a roughly one-kilometre square of Slovenia.",
  unit: "defibrillators",
  color: "#80ff72",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "sources/openstreetmap.org/slovenia.csv")), ",");
    if (!rows[0] || !("@lat" in rows[0])) throw new Error("slovenia.csv: unexpected columns");
    return aedGrid(
      rows.map((r) => ({
        lon: Number(r["@lon"]),
        lat: Number(r["@lat"]),
        allDay: r.opening_hours === "24/7",
      })),
      "Slovenia",
    );
  },
});
