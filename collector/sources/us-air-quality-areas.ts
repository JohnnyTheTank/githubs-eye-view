import { defineSource, type GeoFeature, num } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

/** AirNow contour `gridcode` = air quality index category. Category 1 (good) is left out. */
const CATEGORIES: Record<number, string> = {
  2: "Moderate",
  3: "Unhealthy for sensitive groups",
  4: "Unhealthy",
  5: "Very unhealthy",
  6: "Hazardous",
};
const MAX_AGE_DAYS = 3;

export default defineSource({
  id: "us-air-quality-areas",
  name: "Areas with less than good air (AirNow)",
  repo: "abcotvdata/airquality_tracker",
  category: "nature",
  theme: "environment",
  description: "An area of North America where today's AirNow air quality index is moderate or worse.",
  unit: "AQI category (2 = moderate, 6 = hazardous)",
  style: "fill",
  color: "#e8d21d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/airnow_aq.geojson"));
    if (!Array.isArray(d?.features) || !d.features.length) throw new Error("airnow_aq.geojson has no features");
    const out: GeoFeature[] = [];
    let newest = 0;
    for (const f of d.features) {
      const time = num(f.properties?.Timestamp);
      const code = num(f.properties?.gridcode);
      if (time === undefined || code === undefined) throw new Error("airnow_aq.geojson: unexpected properties");
      newest = Math.max(newest, time);
      const category = CATEGORIES[code];
      const type = f.geometry?.type;
      if (!category || (type !== "Polygon" && type !== "MultiPolygon")) continue;
      out.push({
        type: "Feature",
        geometry: { type, coordinates: roundCoords(f.geometry.coordinates, 3) as any },
        properties: {
          title: `Air quality: ${category.toLowerCase()}`,
          value: code,
          label: category,
          time: new Date(time).toISOString(),
          url: "https://www.airnow.gov/",
        },
      });
    }
    if (Date.now() - newest > MAX_AGE_DAYS * 86_400_000) throw new Error(`stale: ${new Date(newest).toISOString()}`);
    return out;
  },
});
