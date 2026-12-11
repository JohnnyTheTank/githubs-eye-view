import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Spellings of the Brazilian trade statistics that the gazetteer does not know. */
const ALIASES: Record<string, string> = {
  "Cote D Ivoire": "CI",
  "French Guyana": "GF",
};

export default defineSource({
  id: "brazil-farm-exports",
  name: "Where Brazil's crops go",
  repo: "BMR-Com/Brazil--trade",
  category: "society",
  theme: "economy",
  description:
    "Coffee, sugar, soybeans, corn and cotton that Brazil exported to a country in the latest reported month.",
  unit: "million USD in the month",
  color: "#c0eb75",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/exports_2015on.csv")), ",");
    const monthOf = (r: Record<string, string>) => `${r.year}-${String(r.month).padStart(2, "0")}`;
    const newest = rows.map(monthOf).sort().at(-1) ?? "";
    if (!(Date.now() - Date.parse(`${newest}-01`) < 100 * 86_400_000)) throw new Error(`stale: newest ${newest}`);

    const countries = new Map<string, { usd: number; goods: Map<string, number> }>();
    for (const r of rows) {
      if (monthOf(r) !== newest) continue;
      const usd = num(r.fob_usd);
      if (usd === undefined) continue;
      const c = countries.get(r.country_name) ?? { usd: 0, goods: new Map<string, number>() };
      c.usd += usd;
      c.goods.set(r.commodity, (c.goods.get(r.commodity) ?? 0) + usd);
      countries.set(r.country_name, c);
    }

    return compact(
      [...countries].map(([name, c]) => {
        const country = ctx.gaz.country(ALIASES[name] ?? name);
        const millions = Math.round(c.usd / 10_000) / 100;
        if (!country || country.iso2 === "BR" || millions <= 0) return undefined;
        const goods = Object.fromEntries(
          [...c.goods].sort((a, b) => b[1] - a[1]).map(([good, usd]) => [`${good}_usd`, Math.round(usd)]),
        );
        return point(country.lon, country.lat, {
          title: `Brazil → ${country.name}`,
          value: millions,
          label: `$${millions < 10 ? millions.toFixed(1) : Math.round(millions)} M`,
          time: `${newest}-01T00:00:00Z`,
          extra: { month: newest, ...goods },
        });
      }),
    );
  },
});
