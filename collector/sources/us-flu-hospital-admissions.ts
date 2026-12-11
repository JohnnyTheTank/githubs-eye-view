import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-flu-hospital-admissions",
  name: "US flu hospital admissions",
  repo: "cdcepi/FluSight-forecast-hub",
  category: "society",
  theme: "health",
  description: "Weekly new hospital admissions for influenza in each US state.",
  unit: "admissions per 100,000 per week",
  color: "#ffbe0b",
  license: "MIT",
  async collect(ctx) {
    const rows = parseCsv(
      await ctx.text(ctx.raw(this.repo, "main", "target-data/target-hospital-admissions.csv")),
      ",",
    );
    const newest =
      rows
        .map((r) => r.date)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("target-hospital-admissions.csv: no rows");
    return compact(
      rows
        .filter((r) => r.date === newest)
        .map((r) => {
          const state = ctx.gaz.usState(r.location);
          const rate = num(r.weekly_rate);
          if (!state || rate === undefined) return undefined;
          const value = Math.round(rate * 100) / 100;
          return point(state.lon, state.lat, {
            title: state.name,
            value,
            label: `${num(r.value)} admissions`,
            time: r.date,
            extra: { admissions: num(r.value) ?? null },
          });
        }),
    );
  },
});
