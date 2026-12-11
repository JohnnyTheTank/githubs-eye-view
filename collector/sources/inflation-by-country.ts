import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "inflation-by-country",
  name: "Inflation by country",
  repo: "hikmahtech/quantamentry-inflation-data",
  category: "society",
  theme: "economy",
  description: "Year-over-year consumer price inflation in a country, from its latest monthly print.",
  unit: "% per year",
  color: "#ff9d5c",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/highest-inflation.csv")));
    if (!rows.length || !("yoy_pct" in rows[0])) throw new Error("unexpected highest-inflation.csv");
    const oldest = new Date(Date.now() - 200 * 86_400_000).toISOString().slice(0, 7);
    return compact(
      rows.map((r) => {
        const v = num(r.yoy_pct);
        const c = ctx.gaz.country(r.iso3);
        // Countries publish on their own schedules; drop prints older than about half a year.
        if (v === undefined || !c || r.month < oldest) return undefined;
        return point(c.lon, c.lat, {
          title: `Inflation · ${r.country}`,
          value: v,
          label: `${v.toFixed(1)}% a year`,
          time: `${r.month}-01T00:00:00Z`,
          url: "https://www.quantamentry.com/screens/highest-inflation",
          extra: { month: r.month, cumulative_3y_pct: num(r.cum_3y_pct) ?? null },
        });
      }),
    );
  },
});
