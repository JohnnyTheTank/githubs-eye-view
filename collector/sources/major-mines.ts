import { compact, defineSource, point } from "../lib/define.ts";
import { querySqlite } from "../lib/sqlite.ts";

interface Mine {
  name: string;
  company: string | null;
  lat: number | null;
  lng: number | null;
  country: string | null;
  /** A JSON list, for example ["iron_ore"]. */
  commodities: string | null;
}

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
    // The table also lists smelters and recyclers, which are not mines.
    const mines = await querySqlite<Mine>(
      await ctx.bytes(ctx.raw(this.repo, "main", "public/data/mining.db")),
      "SELECT name, company, lat, lng, country, commodities FROM mines WHERE kind NOT IN ('smelter', 'recycler')",
    );
    if (mines.length < 100) throw new Error(`mining.db: only ${mines.length} mines`);
    return compact(
      mines.map((m) => {
        const list: string[] = JSON.parse(m.commodities || "[]");
        const goods = [...new Set(list.map((c) => c.replaceAll("_", " ")))].join(", ");
        return point(m.lng, m.lat, {
          title: m.name,
          label: goods,
          extra: { company: m.company, commodities: goods, country: m.country },
        });
      }),
    );
  },
});
