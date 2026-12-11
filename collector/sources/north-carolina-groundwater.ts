import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "north-carolina-groundwater",
  name: "Groundwater levels (North Carolina)",
  repo: "nicksr1219/nc-water-tracker",
  category: "nature",
  theme: "weather",
  description:
    "A USGS groundwater monitoring well in North Carolina, sized by how its latest level ranks against its own history.",
  unit: "percentile of past levels (0 = lowest, 100 = highest)",
  color: "#6d8cff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/stations.json"));
    if (!Array.isArray(d?.stations)) throw new Error("stations.json has no stations array");
    return compact(
      d.stations
        .filter((s: any) => s.type === "groundwater")
        .map((s: any) => {
          const pct = num(s.percent_normal);
          const depth = num(s.value);
          return point(s.lon, s.lat, {
            title: s.name,
            value: pct,
            label: s.normal_label ?? undefined,
            // "2026-12-10 01:30 PM EST": keep the day.
            time: String(s.time ?? "").slice(0, 10) || undefined,
            url: s.usgs_url,
            extra: { depth_below_ground_ft: depth ?? null, measured: s.time ?? null },
          });
        }),
    );
  },
});
