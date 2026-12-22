import { compact, defineSource, num, point } from "../lib/define.ts";

const LEVELS: Record<string, number> = { Low: 1, Medium: 2, High: 3 };

export default defineSource({
  id: "ethiopia-landslide-risk",
  name: "Landslide risk in Gamo, Ethiopia",
  repo: "abush162223-jpg/gamo-landslide-ews",
  category: "nature",
  theme: "hazards",
  description:
    "One of six places in the Gamo highlands of Ethiopia with the landslide risk that a model derives from slope and recent rain; not an official warning.",
  unit: "risk level (1 low, 2 medium, 3 high)",
  color: "#c9822b",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "results.json"));
    if (!Array.isArray(rows) || !rows[0]?.site_id) throw new Error("results.json: unexpected format");
    const day = rows
      .map((r) => String(r.date))
      .sort()
      .at(-1);
    return compact(
      rows
        .filter((r) => r.date === day)
        .map((r) =>
          point(r.lon, r.lat, {
            title: r.site_name,
            value: LEVELS[r.risk_level] ?? (r.risk_level ? 3 : undefined),
            label: `${String(r.risk_level).toLowerCase()} modelled risk`,
            time: day,
            key: r.site_id,
            extra: {
              risk_score: num(r.risk_score) ?? null,
              rain_today_mm: num(r.today_rainfall_mm) ?? null,
              rain_past_3_days_mm: num(r.antecedent_3day_mm) ?? null,
            },
          }),
        ),
    );
  },
});
