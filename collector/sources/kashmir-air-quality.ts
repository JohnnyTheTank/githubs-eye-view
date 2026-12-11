import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "kashmir-air-quality",
  name: "Air quality in Kashmir (model)",
  repo: "syedhamidali/aqikashmir",
  category: "nature",
  theme: "environment",
  description: "Hourly modelled air quality index (Copernicus CAMS) for a town in the Kashmir region.",
  unit: "US AQI",
  color: "#c77dff",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "output/geojson/aqi-latest.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("aqi-latest.geojson is not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties;
        const aqi = num(p.aqi);
        if (aqi === undefined) return undefined;
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: p.name,
          value: aqi,
          label: `AQI ${aqi}`,
          time: p.time,
          extra: pick(p, ["district", "pm25", "pm10", "no2", "o3", "temp", "hum"]),
        });
      }),
    );
  },
});
