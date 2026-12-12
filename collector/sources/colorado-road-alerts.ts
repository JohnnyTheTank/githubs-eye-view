import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "colorado-road-alerts",
  name: "Road alerts in Colorado",
  repo: "rinchen/cowx",
  category: "transport",
  theme: "transit",
  description:
    "An incident, closure, restriction or roadwork on a Colorado highway, from the state transport department.",
  color: "#ff9f1c",
  license: "Data under its provider's terms, source: Colorado Department of Transportation (CDOT), COtrip; code MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "public/data/cdot-alerts.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("cdot-alerts.geojson: no features");
    return compact(
      (fc.features as any[]).map((f) => {
        if (f.geometry?.type !== "Point") return undefined;
        const p = f.properties;
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: p.roads ? `${p.title} (${p.roads})` : p.title,
          time: p.observed,
          key: p.id,
          extra: { kind: p.source, road_closed: p.closure ? "yes" : null, chain_law: p.chain_law ? "yes" : null },
        });
      }),
    );
  },
});
