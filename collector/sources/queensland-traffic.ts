import { compact, defineSource, pick, point } from "../lib/define.ts";

const PRIORITY: Record<string, number> = { Low: 1, Medium: 2, High: 3, "Red Alert": 4 };

/** A representative point for any geometry: the middle vertex of the first line, or the first point. */
function anchor(g: any): [number, number] | undefined {
  if (!g) return undefined;
  switch (g.type) {
    case "Point":
      return g.coordinates;
    case "MultiPoint":
    case "LineString":
      return g.coordinates[Math.floor(g.coordinates.length / 2)];
    case "MultiLineString":
    case "Polygon":
      return g.coordinates[0]?.[Math.floor(g.coordinates[0].length / 2)];
    case "GeometryCollection":
      for (const sub of g.geometries ?? []) {
        const a = anchor(sub);
        if (a) return a;
      }
      return undefined;
    default:
      return undefined;
  }
}

export default defineSource({
  id: "queensland-traffic",
  name: "Queensland road incidents",
  repo: "drzax/queensland-traffic-conditions",
  category: "transport",
  theme: "transit",
  description:
    "A current roadworks site, hazard, flooded road, crash or closure on Queensland's roads, from QLDTraffic.",
  unit: "priority (1 low … 4 red alert)",
  color: "#ff7849",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("data.geojson: no features");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const c = anchor(f.geometry);
        if (!c) return undefined;
        const road = p.road_summary ?? {};
        return point(c[0], c[1], {
          title: `${p.event_subtype && p.event_subtype !== "N/A" ? p.event_subtype : p.event_type}: ${road.road_name ?? ""}${road.locality ? `, ${road.locality}` : ""}`,
          value: PRIORITY[p.event_priority] ?? 1,
          label: p.impact?.impact_subtype ?? p.event_type,
          time: p.last_updated ?? p.duration?.start,
          url: "https://qldtraffic.qld.gov.au/",
          extra: pick(
            {
              type: p.event_type,
              priority: p.event_priority,
              impact: p.impact?.impact_subtype,
              description: p.description,
              advice: p.advice,
              since: p.duration?.start,
              council: road.local_government_area,
            },
            ["type", "priority", "impact", "description", "advice", "since", "council"],
          ),
        });
      }),
    );
  },
});
