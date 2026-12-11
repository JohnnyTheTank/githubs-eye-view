import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num } from "../lib/define.ts";

export default defineSource({
  id: "radar-interference",
  name: "Radio interference seen by radar satellites",
  repo: "egagli/s1-rfi-inventory",
  category: "infrastructure",
  theme: "space",
  description:
    "A 1° square where at least 5% of the Sentinel-1 radar satellites' listening checks since November 2021 detected radio interference, mostly a sign of strong ground radars.",
  unit: "% of checks with interference",
  style: "fill",
  color: "#b7ff00",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "figures/cells_total.csv")));
    if (rows[0]?.flag_rate_pct === undefined) throw new Error("cells_total.csv: unexpected columns");
    const out: GeoFeature[] = [];
    for (const r of rows) {
      const south = num(r.cell_lat);
      const west = num(r.cell_lon);
      const reports = num(r.reports);
      const rate = num(r.flag_rate_pct);
      // The author's maps also need 300 checks before a rate is shown.
      if (south === undefined || west === undefined || reports === undefined || rate === undefined) continue;
      if (reports < 300 || rate < 5 || south < -90 || south > 89 || west < -180 || west > 179) continue;
      const share = Math.round(rate * 10) / 10;
      const ring: [number, number][] = [
        [west, south],
        [west + 1, south],
        [west + 1, south + 1],
        [west, south + 1],
        [west, south],
      ];
      out.push({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: {
          title: `Radar interference at ${south + 0.5}°, ${west + 0.5}°`,
          value: share,
          label: `${share}% of checks`,
          url: "https://github.com/egagli/s1-rfi-inventory",
          extra: {
            checks: reports,
            with_interference: num(r.flagged) ?? null,
            strong_per_10000: num(r.strong_per_10k) ?? null,
          },
        },
      });
    }
    if (!out.length) throw new Error("cells_total.csv: no cells above the threshold");
    return out.sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0));
  },
});
