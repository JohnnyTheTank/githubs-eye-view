import { compact, defineSource, point } from "../lib/define.ts";

/** Ignore readings older than this. */
const MAX_AGE_HOURS = 48;

export default defineSource({
  id: "england-river-levels",
  name: "River levels (England)",
  repo: "Cadarn/uk-ea-riverlevel-history",
  category: "nature",
  theme: "weather",
  description: "An Environment Agency river gauge in England with its latest water level above the gauge's zero.",
  unit: "m above stage datum",
  color: "#00b4d8",
  license: "unspecified",
  async collect(ctx) {
    // Never clone this repo (its history is huge); the two snapshot files are enough.
    const [readings, stations] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "uk_river_levels.json"), { maxBytes: 60_000_000 }),
      ctx.json(ctx.raw(this.repo, "main", "stations.json"), { maxBytes: 60_000_000 }),
    ]);
    if (!Array.isArray(readings?.items) || !Array.isArray(stations?.items)) throw new Error("unexpected file format");
    const byRef = new Map<string, any>(stations.items.map((s: any) => [s.notation ?? s.stationReference, s]));
    const cutoff = Date.now() - MAX_AGE_HOURS * 3_600_000;
    const seen = new Set<string>();
    return compact(
      readings.items.map((r: any) => {
        // ".../measures/1029TH-level-stage-i-15_min-mASD": river stage, metres above the gauge datum.
        const m = /\/measures\/(.+?)-level-stage-i-15_min-(mASD|m)$/.exec(String(r.measure ?? ""));
        if (!m || typeof r.value !== "number" || Date.parse(r.dateTime) < cutoff) return undefined;
        const s = byRef.get(m[1]);
        if (!s || seen.has(m[1])) return undefined;
        seen.add(m[1]);
        return point(s.long, s.lat, {
          title: [s.riverName, s.label].filter(Boolean).join(" at ") || m[1],
          value: r.value,
          label: `${r.value.toFixed(2)} m`,
          time: r.dateTime,
          url: s.RLOIid ? `https://check-for-flooding.service.gov.uk/station/${s.RLOIid}` : undefined,
          extra: { town: s.town ?? null, catchment: s.catchmentName ?? null, station: m[1] },
        });
      }),
    );
  },
});
