import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "california-air-quality",
  name: "PM2.5 air quality (California area)",
  repo: "ktla5/ca-air-quality-history",
  category: "nature",
  theme: "environment",
  description: "Latest PM2.5 air quality index at an AirNow monitoring station in or near California.",
  unit: "US AQI",
  color: "#80ed99",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json(ctx.raw(this.repo, "main", "ca_air_quality.json"));
    if (!Array.isArray(rows)) throw new Error("ca_air_quality.json is not an array");
    return compact(
      rows.map((r: any) => {
        const aqi = num(r.AQI);
        // AirNow marks missing values with -999.
        if (aqi === undefined || aqi < 0) return undefined;
        return point(r.Longitude, r.Latitude, {
          title: r.SiteName,
          value: aqi,
          label: `AQI ${aqi}`,
          time: `${r.UTC}:00Z`,
          extra: { pollutant: r.Parameter ?? null, agency: r.AgencyName ?? null },
        });
      }),
    );
  },
});
