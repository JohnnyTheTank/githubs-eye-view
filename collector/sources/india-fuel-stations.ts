import { compact, defineSource, point } from "../lib/define.ts";
import { geohashCenter } from "../lib/geo.ts";

export default defineSource({
  id: "india-fuel-stations",
  name: "Fuel stations in India",
  repo: "ForceGT/india-fuel-pumps",
  category: "infrastructure",
  theme: "economy",
  description: "Number of petrol stations listed by India's oil companies inside a grid cell about 150 km wide.",
  unit: "stations",
  color: "#ff8f5a",
  style: "heat",
  license: "MIT",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "dataset/index.json"));
    if (!Array.isArray(index.shards)) throw new Error("index.json: no shards");
    return compact(
      (index.shards as { prefix: string; count: number }[]).map((s) => {
        // Shards are three-character geohash cells.
        const [lon, lat] = geohashCenter(s.prefix);
        // A few upstream records lie in the open ocean, south of any Indian territory.
        if (lat < 6.5) return undefined;
        return point(lon, lat, {
          title: `${s.count} fuel stations in this area`,
          value: s.count,
          label: `${s.count} stations`,
          time: index.generatedAt,
          url: `https://github.com/${this.repo}`,
        });
      }),
    );
  },
});
