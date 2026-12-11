import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "iptv-channels",
  name: "TV channels per country",
  repo: "iptv-org/database",
  category: "society",
  theme: "internet",
  description: "Number of TV channels on air in a country, from the iptv-org community database.",
  unit: "channels",
  color: "#48bfe3",
  license: "Unlicense",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/channels.csv")));
    if (!rows.length || !("country" in rows[0]) || !("closed" in rows[0]))
      throw new Error("channels.csv: unexpected columns");
    const agg = new Map<string, { n: number; cats: Map<string, number> }>();
    for (const r of rows) {
      if (r.closed || r.is_nsfw === "TRUE" || !r.country) continue;
      const a = agg.get(r.country) ?? { n: 0, cats: new Map() };
      a.n++;
      for (const cat of (r.categories || "").split(";").filter(Boolean)) a.cats.set(cat, (a.cats.get(cat) ?? 0) + 1);
      agg.set(r.country, a);
    }
    const out: GeoFeature[] = [];
    for (const [code, a] of agg) {
      const c = ctx.gaz.country(code);
      if (!c) continue;
      const cats = [...a.cats]
        .sort((x, y) => y[1] - x[1])
        .slice(0, 4)
        .map(([k, v]) => `${k} (${v})`)
        .join(", ");
      const f = point(c.lon, c.lat, {
        title: c.name,
        value: a.n,
        label: `${a.n} channels`,
        extra: { top_categories: cats || null },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
