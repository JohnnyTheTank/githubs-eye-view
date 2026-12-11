import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "europe-respiratory-illness",
  name: "Europe respiratory illness rate",
  repo: "EU-ECDC/Respiratory_viruses_weekly_data",
  category: "society",
  theme: "health",
  description: "Weekly primary-care consultations for respiratory or flu-like illness in each European country (ECDC).",
  unit: "consultations per 100,000",
  color: "#5e60ff",
  license: "EUPL-1.2",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/ILIARIRates.csv")), ",").filter(
      (r) => r.age === "total" && num(r.value) !== undefined,
    );
    const newest =
      rows
        .map((r) => r.yearweek)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("ILIARIRates.csv: no rows");
    const [year, week] = newest.split("-W").map(Number);
    // Countries that have not reported in the last four weeks are left out.
    const recent = (yw: string) => {
      const [y, w] = yw.split("-W").map(Number);
      return year * 52 + week - (y * 52 + w) <= 4;
    };
    const best = new Map<string, Record<string, string>>();
    // Newest week wins; in the same week the broader ARI rate beats ILI.
    const rank = (r: Record<string, string>) => `${r.yearweek}|${r.indicator.startsWith("ARI") ? 1 : 0}`;
    for (const r of rows) {
      if (!recent(r.yearweek)) continue;
      const old = best.get(r.countryname);
      if (!old || rank(old) < rank(r)) best.set(r.countryname, r);
    }
    return compact(
      [...best.values()].map((r) => {
        const c = ctx.gaz.country(r.countryname);
        if (!c) return undefined;
        const value = num(r.value) as number;
        const kind = r.indicator.startsWith("ARI") ? "acute respiratory infection" : "influenza-like illness";
        return point(c.lon, c.lat, {
          title: r.countryname,
          value,
          label: `${value} per 100k`,
          extra: { week: r.yearweek, measure: kind },
        });
      }),
    );
  },
});
