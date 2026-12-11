import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "networks-by-country",
  name: "Internet networks per country",
  repo: "ipverse/as-metadata",
  category: "infrastructure",
  theme: "internet",
  description: "Number of autonomous systems (independently run networks) registered in a country.",
  unit: "networks",
  color: "#8c9eff",
  license: "CC0-1.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "as.csv")), ",");
    if (!rows.length || !("country-code" in rows[0])) throw new Error("unexpected as.csv");
    const n = new Map<string, number>();
    for (const r of rows) {
      const cc = r["country-code"];
      if (cc) n.set(cc, (n.get(cc) ?? 0) + 1);
    }
    return compact(
      [...n].map(([cc, count]) => {
        const c = ctx.gaz.country(cc);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: c.name,
          value: count,
          label: `${count} networks`,
          url: `https://github.com/${this.repo}`,
          extra: { country_code: cc },
        });
      }),
    );
  },
});
