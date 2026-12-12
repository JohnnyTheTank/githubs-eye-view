import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-covid-hospital-admissions",
  name: "US COVID hospital admissions",
  repo: "CDCgov/covid19-forecast-hub",
  category: "society",
  theme: "health",
  description: "Weekly new hospital admissions with COVID-19 in each US state.",
  unit: "admissions per week",
  color: "#fb5607",
  license: "US public domain, CC0-1.0 worldwide, source: CDC; code Apache-2.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "target-data/covid-hospital-admissions.csv")), ",");
    const newest =
      rows
        .map((r) => r.target_end_date)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("covid-hospital-admissions.csv: no rows");
    return compact(
      rows
        .filter((r) => r.target_end_date === newest)
        .map((r) => {
          const state = ctx.gaz.usState(r.location);
          const value = num(r.value);
          if (!state || value === undefined) return undefined;
          return point(state.lon, state.lat, {
            title: state.name,
            value,
            label: `${value} admissions`,
            time: r.target_end_date,
          });
        }),
    );
  },
});
