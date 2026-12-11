import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-minimum-wage",
  name: "US minimum wage by state",
  repo: "AvihaiHemo/us-state-pay-laws",
  category: "society",
  theme: "economy",
  description: "Hourly minimum wage in a US state or DC now, and what is set to change in 2027.",
  unit: "USD per hour",
  color: "#00e676",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "us-state-pay-laws-2027.csv")));
    // The column of the current wage is named after its month, e.g. minimum_wage_dec_2026.
    const now = Object.keys(rows[0] ?? {}).find((k) => /^minimum_wage_[a-z]{3}_\d{4}$/.test(k));
    if (!now) throw new Error("unexpected us-state-pay-laws-2027.csv");
    return compact(
      rows.map((r) => {
        const st = ctx.gaz.usState(r.state_code);
        const wage = num(r[now]);
        if (!st || wage === undefined) return undefined;
        if (!(Date.now() - Date.parse(r.checked) < 90 * 86_400_000)) throw new Error(`stale: checked ${r.checked}`);
        const tipped = num(r.tipped_cash_wage_2026);
        return point(st.lon, st.lat, {
          title: st.name,
          value: wage,
          label: `$${wage.toFixed(2)}/h`,
          time: `${r.checked}T12:00:00Z`,
          url: r.wage_source || `https://github.com/${this.repo}`,
          extra: {
            from_1_jan_2027: num(r.minimum_wage_jan_1_2027) ?? null,
            other_2027_change: r.other_2027_change || null,
            tipped_cash_wage: tipped ?? null,
            compiled_by: "Paydar (CC BY 4.0)",
          },
        });
      }),
    );
  },
});
