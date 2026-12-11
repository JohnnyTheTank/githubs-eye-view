import { parseCsv } from "../lib/csv.ts";
import { defineSource } from "../lib/define.ts";
import { type Aed, aedGrid } from "./_aed-grid.ts";

export default defineSource({
  id: "switzerland-defibrillators",
  name: "Defibrillators in Switzerland",
  repo: "defikarte/defi_data",
  category: "society",
  theme: "health",
  description: "Defibrillators (AEDs) mapped in a square of about three kilometres in Switzerland or Liechtenstein.",
  unit: "defibrillators",
  color: "#80ff72",
  license: "MIT",
  async collect(ctx) {
    const read = async (file: string, allDay: boolean): Promise<Aed[]> => {
      const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/csv/${file}.csv`)), ",");
      if (!rows[0] || !("lat" in rows[0]) || !("lon" in rows[0])) throw new Error(`${file}: unexpected columns`);
      return rows.map((r) => ({
        lon: Number(r.lon),
        lat: Number(r.lat),
        // Names, operators and descriptions in the map data can point at households; only the town is used.
        place: r["addr:city"] || undefined,
        allDay,
      }));
    };
    const [open, limited] = await Promise.all([read("defis_ch_24h", true), read("defis_ch_not_24h", false)]);
    return aedGrid([...open, ...limited], "Switzerland", 0.03);
  },
});
