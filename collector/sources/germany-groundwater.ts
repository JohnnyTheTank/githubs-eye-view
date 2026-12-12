import { compact, defineSource, num, point } from "../lib/define.ts";

const CLASS: Record<string, string> = {
  vlow: "very low",
  low: "low",
  normal: "normal",
  high: "high",
  vhigh: "very high",
};

function ordinal(n: number): string {
  const r = Math.round(n);
  const t = r % 100;
  const suffix = t >= 11 && t <= 13 ? "th" : (["th", "st", "nd", "rd"][r % 10] ?? "th");
  return `${r}${suffix}`;
}

export default defineSource({
  id: "germany-groundwater",
  name: "Groundwater levels (Germany)",
  repo: "oesst/groundwater-tracker",
  category: "nature",
  theme: "weather",
  description: "A groundwater monitoring well in Germany, sized by how its latest level ranks against its own history.",
  unit: "percentile of past levels (0 = lowest, 100 = highest)",
  color: "#3d7bff",
  license:
    "Licence per state office, mostly DL-DE BY 2.0: BGR (GRUVO), WSV (PEGELONLINE), LfU Bayern, SenMVKU Berlin, LUBW, LANUK NRW, NLWKN, HLNUG, BUKEA Hamburg; code Apache-2.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(d?.stations)) throw new Error("latest.json has no stations array");
    const sources = new Map<string, string>((d.sources ?? []).map((s: any) => [s.id, s.name]));
    return compact(
      d.stations
        // PEGELONLINE entries are river gauges, not wells; stale wells have no recent reading.
        .filter((s: any) => s.source !== "pegelonline" && !s.stale)
        .map((s: any) => {
          const pct = num(s.pct);
          return point(s.lon, s.lat, {
            title: s.name || s.id,
            value: pct,
            label: `${CLASS[s.cls] ?? s.cls ?? "?"}${pct !== undefined ? ` (${ordinal(pct)} percentile)` : ""}`,
            time: s.measured_at,
            extra: {
              state: s.state ?? null,
              depth_below_ground_m: s.flur ?? null,
              level_m_asl: s.nhn ?? null,
              trend: s.trend ?? null,
              data: sources.get(s.source) ?? s.source ?? null,
            },
          });
        }),
    );
  },
});
