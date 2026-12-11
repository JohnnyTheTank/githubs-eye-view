import { defineSource } from "../lib/define.ts";
import { aedGrid } from "./_aed-grid.ts";

export default defineSource({
  id: "seoul-defibrillators",
  name: "Defibrillators in Seoul",
  repo: "sojw/seoul-nearby",
  category: "society",
  theme: "health",
  description: "Public defibrillators (AEDs) registered in a roughly one-kilometre square of Seoul.",
  unit: "defibrillators",
  color: "#80ff72",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/aed.json"));
    if (!Array.isArray(list) || list.length < 1000) throw new Error("aed.json: unexpected shape");
    return aedGrid(
      list.map((a) => ({
        lon: Number(a.lng),
        lat: Number(a.lat),
        place: a.n,
        // h holds Monday..Sunday and public holidays.
        allDay: Array.isArray(a.h) && a.h.every((h: unknown) => h === "0000-2400"),
      })),
      "Seoul",
    );
  },
});
