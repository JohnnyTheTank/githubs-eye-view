import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";

export default defineSource({
  id: "southeast-asia-ferry-links",
  name: "Island ferry links in the Philippines and Indonesia",
  repo: "laosbustickets/southeast-asia-transport-data",
  category: "transport",
  theme: "ships",
  description:
    "A passenger ferry connection between two ports or islands (drawn as a straight line, not the sea route).",
  style: "line",
  color: "#4de8c2",
  // The route files state ODbL for their positions; the repository itself has no licence file.
  license: "unspecified",
  async collect(ctx) {
    const files = await Promise.all(
      [
        ["Philippines", "philippines/philippines-ferry-routes.json"],
        ["Indonesia", "indonesia/indonesia-transport-routes.json"],
      ].map(async ([country, path]) => ({ country, d: await ctx.json(ctx.raw(this.repo, "main", path)) })),
    );
    const out: GeoFeature[] = [];
    for (const { country, d } of files) {
      for (const r of d.routes as any[]) {
        const from = validLonLat(r.fromLon, r.fromLat);
        const to = validLonLat(r.toLon, r.toLat);
        if (!from || !to) continue;
        out.push({
          type: "Feature",
          geometry: { type: "LineString", coordinates: [from, to] },
          properties: {
            title: `${r.from} to ${r.to}`,
            time: r.checked || d.updated,
            url: r.page || undefined,
            extra: { country, operators: (r.operators ?? []).join(", ") || null },
          },
        });
      }
    }
    return out;
  },
});
