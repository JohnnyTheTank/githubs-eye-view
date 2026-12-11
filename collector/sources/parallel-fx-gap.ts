import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "parallel-fx-gap",
  name: "Official vs parallel exchange rates",
  repo: "sobe-tech/official-exchange-rates",
  category: "society",
  theme: "economy",
  description:
    "A country's official central-bank exchange rate; bigger dots mean a larger gap to the parallel (black-market or P2P) rate.",
  unit: "% gap to parallel rate",
  color: "#c3f73a",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/official-rates.csv")));
    if (!rows.length || !("code" in rows[0])) throw new Error("official-rates.csv: unexpected columns");
    // One page per language, so currencies repeat; keep one row per currency, preferring the USD base.
    const byCode = new Map<string, Record<string, string>>();
    const slugs = new Map<string, string[]>();
    for (const r of rows) {
      const prev = byCode.get(r.code);
      if (!prev || (prev.base !== "USD" && r.base === "USD")) byCode.set(r.code, r);
      // ".../for/india/" names the country; currency alone is ambiguous (INR is also used in Bhutan).
      const slug = /\/for\/([^/]+)/.exec(r.page ?? "")?.[1];
      if (slug) slugs.set(r.code, [...(slugs.get(r.code) ?? []), slug.replace(/-/g, " ")]);
    }
    return compact(
      [...byCode.values()].map((r) => {
        const country =
          (slugs.get(r.code) ?? []).map((sl) => ctx.gaz.country(sl)).find(Boolean) ?? ctx.gaz.countryByCurrency(r.code);
        if (!country) return undefined;
        const gap = num(r.gap_pct);
        const rate = num(r.rate);
        return point(country.lon, country.lat, {
          title: `${country.name}: 1 ${r.base} = ${rate} ${r.code}`,
          value: gap,
          label: gap !== undefined ? `parallel rate ${gap}% higher` : "no parallel rate",
          time: r.snapshot_utc || undefined,
          url: r.page,
          extra: {
            central_bank: r.bank || null,
            official_rate: rate ?? null,
            rate_date: r.bank_date || null,
            parallel_source: r.gap_source || null,
          },
        });
      }),
    );
  },
});
