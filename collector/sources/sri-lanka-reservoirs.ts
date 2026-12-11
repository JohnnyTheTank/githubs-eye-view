import { compact, defineSource, num, point } from "../lib/define.ts";
import { RESERVOIR_REPO, table } from "./_global-reservoirs.ts";
import { SRI_LANKA } from "./_reservoir-positions.ts";

export default defineSource({
  id: "sri-lanka-reservoirs",
  name: "Reservoirs in Sri Lanka",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A reservoir in the daily water bulletin of the Mahaweli Authority of Sri Lanka and how full it is.",
  unit: "% of capacity",
  color: "#22d3ee",
  license:
    "unspecified: data of the Mahaweli Authority of Sri Lanka, whose site carries a copyright notice only and no reuse terms",
  async collect(ctx) {
    const rows = await table(ctx, "data/srilanka/mahaweli/timeseries/srilanka_wms_reservoirs.csv");
    const cutoff = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
    // The newest reading of each reservoir.
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const date = r.measurement_date;
      if (!date || date < cutoff || !r.reservoir_name) continue;
      const old = latest.get(r.reservoir_name);
      if (!old || old.measurement_date! < date) latest.set(r.reservoir_name, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const pos = SRI_LANKA[r.reservoir_name!];
        const pct = num(r.storage_pct);
        if (!pos || pct === undefined || pct < 0 || pct > 200) return undefined;
        return point(pos[0], pos[1], {
          title: r.reservoir_name!,
          value: pct,
          label: `${Math.round(pct)}% full`,
          time: r.measurement_date,
          extra: {
            managed_as: r.section || null,
            capacity_million_m3: num(r.cap_mcm) ?? null,
            stored_million_m3: num(r.storage_mcm) ?? null,
            level_m: num(r.water_level_masl) ?? null,
            rain_24h_mm: num(r.rain_24h_mm) ?? null,
            spill_m3_per_s: num(r.spill_downstream_m3s) ?? null,
          },
        });
      }),
    );
  },
});
