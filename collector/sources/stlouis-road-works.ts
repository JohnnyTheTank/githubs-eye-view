import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "stlouis-road-works",
  name: "Road works and incidents in St. Louis",
  repo: "ihelfrich/stl-digital-twin",
  category: "transport",
  theme: "transit",
  description: "An active work zone or incident on a state road in St. Louis, from Missouri's transport department.",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "public/data/traffic-feed.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("traffic-feed.geojson: no features");
    const words = (s: unknown) => String(s ?? "").toLowerCase();
    // Only road, kind and impact: the file also names staff and contractors.
    return compact(
      (fc.features as any[]).map((f) => {
        if (f.geometry?.type !== "Point") return undefined;
        const p = f.properties;
        const kind = words(p.WORK_TYPE || p.TYPE_CODE) || "work zone";
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: `${kind[0].toUpperCase()}${kind.slice(1)}: ${p.TRAVELWAY_NAME}`,
          extra: { impact: words(p.LEVEL_OF_IMPACT_CODE) || null },
        });
      }),
    );
  },
});
