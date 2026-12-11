import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Market region → [name, lon, lat] of the state capital. */
const REGIONS: Record<string, [string, number, number]> = {
  NSW1: ["New South Wales", 151.21, -33.87],
  QLD1: ["Queensland", 153.03, -27.47],
  SA1: ["South Australia", 138.6, -34.93],
  TAS1: ["Tasmania", 147.33, -42.88],
  VIC1: ["Victoria", 144.96, -37.81],
};

export default defineSource({
  id: "australia-nem-renewables",
  name: "Australia's renewable electricity by state",
  repo: "Guinerve/nem-pulse",
  category: "infrastructure",
  theme: "energy",
  description:
    "Share of renewables in a state's electricity generation on the latest complete day (National Electricity Market).",
  unit: "% renewable",
  color: "#8cff66",
  license: "MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/latest.csv")));
    const day = rows
      .map((r) => r.date)
      .sort()
      .at(-1);
    if (!day || !(Date.now() - Date.parse(day) < 14 * 86_400_000)) throw new Error(`stale: last day ${day}`);
    return compact(
      rows
        .filter((r) => r.date === day)
        .map((r) => {
          const region = REGIONS[r.region];
          const share = num(r.renewable_share);
          if (!region || share === undefined) return undefined;
          const pct = Math.round(share * 100);
          return point(region[1], region[2], {
            title: `Electricity · ${region[0]}`,
            value: pct,
            label: `${pct}% renewable`,
            time: `${day}T12:00:00+10:00`,
            url: "https://github.com/Guinerve/nem-pulse",
            extra: {
              average_price_aud_mwh: num(r.avg_price) ?? null,
              average_demand_mw: num(r.avg_demand_mw) ?? null,
              grams_co2_per_kwh: num(r.intensity_g_per_kwh) ?? null,
              negative_price_intervals: num(r.negative_intervals) ?? null,
            },
          });
        }),
    );
  },
});
