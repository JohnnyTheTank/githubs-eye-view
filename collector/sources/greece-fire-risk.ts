import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "greece-fire-risk",
  name: "Wildfire risk in Greece",
  repo: "mbolotis/greekfireprediction.github.io",
  category: "nature",
  theme: "hazards",
  description: "One of 47 areas of Greece with the wildfire risk level that a model predicts for the forecast day.",
  // Five levels, spread over 0 to 100 so that they compare with the scores of the other sources in the merged layer.
  unit: "risk level (0 very low, 100 very high)",
  color: "#ff7a00",
  license: "Apache-2.0",
  cadence: "daily",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "risk.json"));
    if (!Array.isArray(d.areas) || !Array.isArray(d.levels)) throw new Error("risk.json: unexpected format");
    return compact(
      d.areas.map((a: any) => {
        const i = d.levels.indexOf(a.level);
        if (i < 0) return undefined;
        return point(a.lon, a.lat, {
          title: a.name_en || a.name_el,
          value: Math.round((i / (d.levels.length - 1)) * 100),
          label: `${String(a.level).replaceAll("-", " ")} risk`,
          time: d.forecast_date,
          url: "https://github.com/mbolotis/greekfireprediction.github.io",
          key: a.id,
          extra: {
            forecast_for: d.forecast_date ?? null,
            riskiest_hour: a.hour || null,
            temperature_c: num(a.temp_c) ?? null,
            wind_kmh: num(a.wind_kmh) ?? null,
          },
        });
      }),
    );
  },
});
