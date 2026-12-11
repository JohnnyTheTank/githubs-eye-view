import { compact, defineSource, point } from "../lib/define.ts";

interface BeefData {
  months: string[];
  countries: { name: string; iso: string }[];
  /** [month, country, product, quota channel, pounds, US dollars, …] */
  imp: number[][];
}

export default defineSource({
  id: "us-beef-imports",
  name: "Where US beef imports come from",
  repo: "AgEconTools/beeftrade",
  category: "nature",
  theme: "environment",
  description: "Beef a country shipped to the United States in the latest twelve months of trade data.",
  unit: "tonnes",
  color: "#ff8f8f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<BeefData>(ctx.raw(this.repo, "main", "data/beef.json"));
    if (!Array.isArray(d.imp) || !Array.isArray(d.countries) || !d.months?.length) {
      throw new Error("beef.json: unexpected format");
    }
    const from = d.months.length - 12;
    const totals = new Map<number, { lb: number; usd: number }>();
    for (const [month, country, , , lb, usd] of d.imp) {
      if (month < from) continue;
      const t = totals.get(country) ?? { lb: 0, usd: 0 };
      t.lb += lb;
      t.usd += usd;
      totals.set(country, t);
    }
    const last = d.months[d.months.length - 1];
    return compact(
      [...totals].map(([i, t]) => {
        const c = d.countries[i];
        const place = c && (ctx.gaz.country(c.iso) ?? ctx.gaz.country(c.name));
        const tonnes = Math.round(t.lb / 2204.62);
        if (!place || tonnes < 1) return undefined;
        return point(place.lon, place.lat, {
          title: c.name,
          value: tonnes,
          label: `${tonnes.toLocaleString("en-US")} t`,
          time: `${last}-01T00:00:00Z`,
          url: "https://github.com/AgEconTools/beeftrade",
          extra: { tonnes_in_12_months: tonnes, value_usd: Math.round(t.usd), data_through: last },
        });
      }),
    );
  },
});
