import { compact, defineSource, num, point } from "../lib/define.ts";

interface AzForecast {
  date?: string;
  region?: string;
  risk_level?: string;
  probability?: number;
  risk_score?: number;
  temperature?: number;
  wind?: number;
  humidity?: number;
  Latitude?: number;
  Longitude?: number;
}

export default defineSource({
  id: "azerbaijan-wildfire-risk",
  name: "Wildfire risk in Azerbaijan",
  repo: "Manheim666/Wildfire",
  category: "nature",
  theme: "hazards",
  description: "One of 16 cities in Azerbaijan with today's modelled wildfire risk score and weather conditions.",
  color: "#ff7a00",
  unit: "risk score",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<AzForecast[]>(ctx.raw(this.repo, "main", "docs/data/forecast_30_days.json"));
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("Expected non-empty array in forecast_30_days.json");
    // Keep the earliest forecast date (today's run) for each region.
    const firstDate = rows
      .map((r) => r.date ?? "")
      .filter(Boolean)
      .sort()[0];
    const todayRows = rows.filter((r) => r.date === firstDate);
    return compact(
      todayRows.map((r) => {
        const score = num(r.risk_score);
        const prob = num(r.probability);
        return point(r.Longitude, r.Latitude, {
          title: r.region || "Azerbaijan",
          value: score,
          label: [r.risk_level, score !== undefined ? `${score.toFixed(1)}/100` : undefined]
            .filter(Boolean)
            .join(" · "),
          time: firstDate ? `${firstDate}T00:00:00Z` : undefined,
          key: r.region,
          extra: {
            risk_level: r.risk_level ?? null,
            risk_score: score ?? null,
            probability_pct: prob !== undefined ? Math.round(prob * 1000) / 10 : null,
            temperature_c: num(r.temperature) ?? null,
            wind_kmh: num(r.wind) ?? null,
            humidity_pct: num(r.humidity) ?? null,
          },
        });
      }),
    );
  },
});
