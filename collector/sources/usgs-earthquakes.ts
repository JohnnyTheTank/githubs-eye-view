import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "usgs-earthquakes",
  name: "Earthquakes M2.5+ (USGS)",
  repo: "simonw/usgs-scraper",
  category: "nature",
  theme: "hazards",
  description: "Every magnitude 2.5+ earthquake worldwide in the past day, as recorded by the USGS.",
  unit: "magnitude",
  color: "#ff6b3d",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "usgs.json"));
    return compact(
      fc.features.map((f: any) =>
        point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: f.properties.place ?? "Earthquake",
          value: f.properties.mag,
          label: `M${f.properties.mag}`,
          time: new Date(f.properties.time).toISOString(),
          url: f.properties.url,
          extra: { depth_km: f.geometry.coordinates[2], tsunami: f.properties.tsunami === 1 },
        }),
      ),
    );
  },
});
