import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "colorado-road-cameras",
  name: "Road cameras in Colorado",
  repo: "rinchen/cowx",
  category: "transport",
  theme: "transit",
  description: "A traffic camera of the Colorado transport department, with a link to the official map.",
  color: "#7dd3fc",
  license: "Data under its provider's terms, source: Colorado Department of Transportation (CDOT), COtrip; code MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "public/data/cdot-cameras.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("cdot-cameras.geojson: no features");
    return compact(
      (fc.features as any[]).map((f) =>
        point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: f.properties.name,
          url: f.properties.pageUrl,
          key: String(f.properties.id),
        }),
      ),
    );
  },
});
