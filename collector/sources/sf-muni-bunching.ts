import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "sf-muni-bunching",
  name: "San Francisco bus bunching and gaps",
  repo: "ksitcode00/sf-transit-pulse-site",
  category: "transport",
  theme: "transit",
  description: "A stop where Muni vehicles of one line are predicted to arrive bunched together or after a long gap.",
  unit: "minutes between vehicles",
  color: "#ffb02e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "site/data/live-transit.json"));
    if (!Array.isArray(d.routes)) throw new Error("live-transit.json: no routes array");
    const out: (GeoFeature | undefined)[] = [];
    for (const r of d.routes) {
      // Several predictions per stop: keep the worst of each kind per route direction.
      const worst = new Map<string, any>();
      for (const e of r.spacing_events ?? []) {
        const score = e.type === "BUNCHING" ? -e.gap_min : e.gap_min;
        const old = worst.get(e.type);
        if (!old || score > (old.type === "BUNCHING" ? -old.gap_min : old.gap_min)) worst.set(e.type, e);
      }
      for (const e of worst.values()) {
        const kind = e.type === "BUNCHING" ? "bunching" : "long gap";
        out.push(
          point(e.lon, e.lat, {
            title: `Muni ${r.route_id}: ${kind} at ${e.location_name}`,
            value: e.gap_min,
            label: `${e.gap_min} min (usual ${e.typical_gap_min})`,
            time: e.prediction_time,
            extra: { line: r.route_id, usual_gap_min: e.typical_gap_min, direction: r.direction_label },
          }),
        );
      }
    }
    return compact(out);
  },
});
