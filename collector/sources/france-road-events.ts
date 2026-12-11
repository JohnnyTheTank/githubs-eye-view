import { compact, defineSource, point } from "../lib/define.ts";

const TYPES: Record<string, string> = {
  roadwork: "Roadworks",
  accident: "Accident",
  congestion: "Congestion",
  obstacle: "Obstacle",
  closure: "Closure",
  weather: "Weather hazard",
};

export default defineSource({
  id: "france-road-events",
  name: "French road incidents and works",
  repo: "thepriben/dataroads-FR84",
  category: "transport",
  theme: "transit",
  description: "A current incident, roadworks or traffic measure on the French national road network (Bison Futé).",
  color: "#ff8c1a",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/external/road-events.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("road-events.geojson: no features");
    const now = Date.now();
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const start = Date.parse(p.start_time);
        const end = Date.parse(p.end_time);
        if (!Number.isNaN(end) && end < now) return undefined;
        if (!Number.isNaN(start) && start > now + 86_400_000) return undefined;
        // Open-ended entries older than a year are standing rules, not news.
        if (Number.isNaN(end) && start < now - 365 * 86_400_000) return undefined;
        const kind = TYPES[p.event_type] ?? String(p.event_type ?? "Road event").replace(/_/g, " ");
        const [lon, lat] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: `${kind}${p.road_name ? ` on ${p.road_name}` : ""}${p.commune ? `, ${p.commune}` : ""}`,
          label: kind,
          time: Number.isNaN(start) ? undefined : new Date(start).toISOString(),
          extra: {
            description: p.description ? String(p.description).slice(0, 200) : null,
            until: p.end_time || null,
            operator: p.source ?? null,
          },
        });
      }),
    );
  },
});
