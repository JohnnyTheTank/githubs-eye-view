import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "egypt-air-quality",
  name: "Air quality in Egyptian cities (model)",
  repo: "mazenelnaghy-code/egypt-air-quality",
  category: "nature",
  theme: "environment",
  description: "Latest modelled hourly air quality index for a major city in Egypt.",
  unit: "US AQI",
  color: "#e9c46a",
  license: "CC BY 4.0, weather and air quality data by Open-Meteo.com; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/data/mart_latest_city.csv")));
    if (!rows.length || !("us_aqi" in rows[0])) throw new Error("unexpected CSV header");
    return compact(
      rows.map((r) => {
        const aqi = num(r.us_aqi);
        if (aqi === undefined) return undefined;
        return point(r.longitude, r.latitude, {
          title: r.city_name,
          value: aqi,
          label: `AQI ${aqi} (${r.aqi_category})`,
          time: `${r.observed_at.replace(" ", "T")}Z`,
          extra: {
            governorate: r.governorate || null,
            pm2_5: num(r.pm2_5) ?? null,
            pm10: num(r.pm10) ?? null,
            temperature_c: num(r.temperature_c) ?? null,
            humidity_percent: num(r.humidity_pct) ?? null,
          },
        });
      }),
    );
  },
});
