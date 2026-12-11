import { compact, defineSource, point } from "../lib/define.ts";

/** Advisories older than this are treated as lifted, since the state rarely posts an explicit end. */
const MAX_AGE_DAYS = 90;
const TIER: Record<string, number> = { caution: 1, warning: 2, danger: 3 };

export default defineSource({
  id: "ca-algae-advisories",
  name: "Toxic algae advisories (California)",
  repo: "ChelseaKR/ca-algae-alerts",
  category: "nature",
  theme: "environment",
  description:
    "A lake or river where the latest harmful algal bloom report of the past 90 days is a caution, warning or danger advisory.",
  unit: "1 = caution, 2 = warning, 3 = danger",
  color: "#39e07a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "pipeline/data/history.json"), { maxBytes: 60_000_000 });
    if (!d?.records || typeof d.records !== "object") throw new Error("history.json has no records");
    // Keep the most recent report per water body.
    const latest = new Map<string, any>();
    for (const { record: r } of Object.values<any>(d.records)) {
      if (!r?.water_key) continue;
      const prev = latest.get(r.water_key);
      if (!prev || String(r.date ?? "") > String(prev.date ?? "")) latest.set(r.water_key, r);
    }
    const cutoff = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      [...latest.values()]
        .filter((r) => TIER[r.tier] && String(r.date ?? "") >= cutoff && !r.end_date)
        .sort((a, b) => TIER[b.tier] - TIER[a.tier])
        .map((r) =>
          point(r.lon, r.lat, {
            title: r.water_name || r.landmark || "Water body",
            value: TIER[r.tier],
            label: r.level,
            time: r.date,
            extra: {
              state: r.state,
              county: r.county_text || null,
              landmark: r.landmark && r.landmark !== r.water_name ? r.landmark : null,
              detail: r.detail || null,
            },
          }),
        ),
    );
  },
});
