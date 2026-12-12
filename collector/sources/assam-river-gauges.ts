import { compact, defineSource, num, point } from "../lib/define.ts";

type Station = {
  gauge_id: string;
  site_name: string;
  river: string | null;
  district: string | null;
  coordinates: [number, number] | null;
  level_m: number | null;
  warning_level_m: number | null;
  danger_level_m: number | null;
  status: string | null;
  observed_at: string | null;
  source_url: string | null;
};

export default defineSource({
  id: "assam-river-gauges",
  name: "River gauges in Assam (CWC)",
  repo: "Shady-2096/axom-flood",
  category: "nature",
  theme: "weather",
  description:
    "A Central Water Commission gauge in Assam, India, with the water level it last reported and its warning and danger levels.",
  unit: "m",
  color: "#2dd4bf",
  license: "Data belongs to the Central Water Commission (CWC), India; code AGPL-3.0",
  async collect(ctx) {
    // current.json points at a snapshot file whose name changes on every run.
    const pointer = await ctx.json<{ snapshot_url?: string }>(
      ctx.raw(this.repo, "main", "data/processed/cwc/current.json"),
    );
    if (!pointer.snapshot_url) throw new Error("current.json: no snapshot_url");
    const snap = await ctx.json<{ stations: Station[] }>(ctx.raw(this.repo, "main", pointer.snapshot_url));
    if (!Array.isArray(snap.stations)) throw new Error("snapshot: no stations array");
    return compact(
      snap.stations.map((s) => {
        const level = num(s.level_m);
        if (level === undefined || !s.coordinates) return undefined;
        return point(s.coordinates[0], s.coordinates[1], {
          title: s.river ? `${s.site_name} (${s.river})` : s.site_name,
          value: level,
          label: `${level} m`,
          time: s.observed_at ?? undefined,
          url: s.source_url ?? undefined,
          key: s.gauge_id,
          extra: {
            district: s.district,
            status: s.status,
            warning_level_m: s.warning_level_m,
            danger_level_m: s.danger_level_m,
          },
        });
      }),
    );
  },
});
