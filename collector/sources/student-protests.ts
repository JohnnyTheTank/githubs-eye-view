import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "student-protests",
  name: "Student protest news",
  repo: "roddesbordes-dev/student-protest-tracker",
  category: "society",
  theme: "security",
  description:
    "News reports of student protests in a country over the recent window (GDELT), flagged when unusually high for that country.",
  unit: "news reports",
  color: "#ffd23f",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/data/latest.csv")));
    if (!rows.length || !("country" in rows[0]) || !("reports" in rows[0]))
      throw new Error("latest.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        const reports = num(r.reports);
        if (!reports) return undefined;
        const c = ctx.gaz.country(r.country);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: r.country,
          value: reports,
          label: `${reports} reports${r.tier === "elevated" ? " (elevated)" : ""}`,
          extra: {
            level: r.tier || null,
            percentile_vs_own_past: num(r.percentile) ?? null,
            reports_per_week: num(r.reports_per_week) ?? null,
            active_days: num(r.active_days) ?? null,
            articles: num(r.articles) ?? null,
          },
        });
      }),
    );
  },
});
