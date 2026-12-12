import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "major-mines",
  name: "Mines of the large mining companies",
  repo: "kadoa-org/world-mining-monitor",
  category: "infrastructure",
  theme: "environment",
  description: "A mine or mining district whose output one of the world's large mining companies reports.",
  color: "#e0a458",
  license: "Data from public company reports, provided for research and educational use; code MIT",
  cadence: "static",
  async collect(ctx) {
    const mines = await ctx.json(ctx.raw(this.repo, "main", "data/mines-coordinates.json"));
    if (!Array.isArray(mines) || !mines.length || !("commodities" in mines[0]))
      throw new Error("mines-coordinates.json: unexpected format");
    return compact(
      mines.map((m: any) => {
        const goods = (m.commodities ?? []).map((c: string) => c.replaceAll("_", " ")).join(", ");
        return point(m.lng, m.lat, {
          title: m.name,
          label: goods,
          extra: { company: m.company ?? null, commodities: goods, country: m.country ?? null },
        });
      }),
    );
  },
});
