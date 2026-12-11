import { compact, defineSource, pick, point } from "../lib/define.ts";

/**
 * Approximate centres of United Utilities' reservoir groups in North West England and Wales,
 * from well-known reservoir locations (Haweswater/Thirlmere in the Lake District, the Pennine
 * reservoirs above Manchester, Lake Vyrnwy for "Dee & Vyrnwy", Castle Carrock for Carlisle,
 * Ennerdale/Crummock Water for West Cumbria). "Regional Total" is placed near Warrington, UU's HQ.
 */
const COORDS: Record<string, [number, number]> = {
  "Regional Total": [-2.6, 53.39],
  Carlisle: [-2.72, 54.88],
  "West Cumbria": [-3.38, 54.52],
  "Haweswater & Thirlmere": [-2.95, 54.55],
  "Pennine Sources": [-2.05, 53.6],
  "Dee & Vyrnwy Reservoirs": [-3.47, 52.77],
};

export default defineSource({
  id: "united-utilities-reservoirs",
  name: "North West England reservoir stocks",
  repo: "johnmckerrell/united-utilities-water-levels",
  category: "nature",
  theme: "weather",
  description:
    "How full each United Utilities reservoir group in North West England is, from the latest weekly report.",
  unit: "% full",
  color: "#4dd0e1",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data.json"));
    if (!Array.isArray(d) || d.length === 0) throw new Error("data.json is empty");
    const latest = d.reduce((a, b) => (a.date > b.date ? a : b));
    return compact(
      latest.reservoirs.map((r: any) => {
        const c = COORDS[r.name];
        if (!c) return undefined;
        return point(c[0], c[1], {
          title: r.name,
          value: r.actual,
          label: `${r.actual}% full`,
          time: new Date(`${latest.date}T00:00:00Z`).toISOString(),
          extra: pick({ ...r, ...(r.name.startsWith("Haweswater") ? { thirlmereDepth: latest.thirlmereDepth } : {}) }, [
            "change",
            "avgYear",
            "lastYear",
            "thirlmereDepth",
          ]),
        });
      }),
    );
  },
});
