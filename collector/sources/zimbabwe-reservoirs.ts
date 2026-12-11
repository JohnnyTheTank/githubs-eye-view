import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { RESERVOIR_REPO, table } from "./_global-reservoirs.ts";
import { ZIMBABWE } from "./_reservoir-positions.ts";

const DIR = "data/zimbabwe/zinwa";

/** "Chivero" -> "Chivero" and "WILLIAM LAURIE" -> "William Laurie". */
function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

export default defineSource({
  id: "zimbabwe-reservoirs",
  name: "Reservoirs in Zimbabwe",
  repo: RESERVOIR_REPO,
  category: "infrastructure",
  theme: "weather",
  description: "A dam in the weekly storage report of the Zimbabwe National Water Authority and how full it is.",
  unit: "% of capacity",
  color: "#fbbf24",
  license:
    "unspecified: data of ZINWA (Zimbabwe National Water Authority), whose site carries a copyright notice only and no reuse terms",
  async collect(ctx) {
    const [meta, rows] = await Promise.all([
      table(ctx, `${DIR}/metadata/zimbabwe_zinwa_dam_attributes.csv`),
      ctx.text(ctx.raw(RESERVOIR_REPO, "main", `${DIR}/timeseries/zimbabwe_zinwa_timeseries.csv`)),
    ]);
    const attrs = new Map(meta.map((m) => [m.dam!, m]));
    // The newest reading of each variable for each dam, within three weeks.
    const cutoff = new Date(Date.now() - 21 * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, { date: string; value: number }>();
    for (const r of parseCsv(rows, ",")) {
      const date = r.obs_date!;
      const value = num(r.value);
      if (date < cutoff || value === undefined) continue;
      const key = `${r.dam}|${r.variable}`;
      if (!latest.has(key) || latest.get(key)!.date < date) latest.set(key, { date, value });
    }
    return compact(
      [...attrs.keys()].map((dam) => {
        const pos = ZIMBABWE[dam];
        const pct = latest.get(`${dam}|storage_pct`);
        if (!pos || !pct || pct.value < 0 || pct.value > 200) return undefined;
        const a = attrs.get(dam)!;
        return point(pos[0], pos[1], {
          title: `${titleCase(dam)} dam`,
          value: pct.value,
          label: `${Math.round(pct.value)}% full`,
          time: pct.date,
          extra: {
            catchment: a.catchment || null,
            purpose_code: a.purpose || null,
            full_supply_capacity_million_m3: latest.get(`${dam}|full_supply_capacity_mcm`)?.value ?? null,
            stored_million_m3: latest.get(`${dam}|storage_mcm`)?.value ?? null,
            change_in_week_points: latest.get(`${dam}|storage_pct_change_week`)?.value ?? null,
          },
        });
      }),
    );
  },
});
