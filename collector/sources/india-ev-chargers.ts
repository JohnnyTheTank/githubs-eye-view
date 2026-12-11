import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

/** The full list has 30,000 stations: only fast DC ones are drawn. */
const MIN_KW = 50;
const MAX = 3000;

export default defineSource({
  id: "india-ev-chargers",
  name: "Fast electric car chargers in India",
  repo: "reclaimchennai/india-ev-charging-dataset",
  category: "infrastructure",
  theme: "energy",
  description: `A public DC charging station of at least ${MIN_KW} kW in India (an even sample of up to ${MAX}).`,
  unit: "kW",
  color: "#39ffb0",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/charging_stations.csv")), ",").filter(
      (r) => (num(r.max_power_kw) ?? 0) >= MIN_KW && (num(r.max_power_kw) ?? 0) <= 500 && (num(r.dc_points) ?? 0) > 0,
    );
    const keyOf = (r: Record<string, string>) => `${r.lat},${r.lng},${r.operator}`;
    const picked = sampleByKey(rows, MAX, keyOf);
    return compact(
      picked.map((r) => {
        const kw = num(r.max_power_kw)!;
        const lat = num(r.lat);
        const lon = num(r.lng);
        // Mainland India and its islands.
        if (lat === undefined || lon === undefined || lat < 6 || lat > 37 || lon < 68 || lon > 98) return undefined;
        return point(lon, lat, {
          key: keyOf(r),
          title: `${r.operator || "Charger"}, ${r.city || r.district || r.state}`,
          value: kw,
          label: `${kw} kW`,
          extra: {
            state: r.state || null,
            connectors: r.connectors || null,
            dc_points: num(r.dc_points) ?? null,
            price: r.pricing || null,
          },
        });
      }),
    );
  },
});
