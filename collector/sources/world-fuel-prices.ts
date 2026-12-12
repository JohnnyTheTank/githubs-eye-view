import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "world-fuel-prices",
  name: "Petrol prices by country",
  repo: "UrsaCode/oilprice",
  category: "society",
  theme: "economy",
  description: "Latest official or national average price of a litre of regular petrol in a country, in US dollars.",
  unit: "USD/litre",
  color: "#ffb347",
  license:
    "Prices under their publishers' own terms (OGRA, EIA, DESNZ, European Commission, ANP, CRE, BPC, PPAC and others); Pakistan: ek litre; code MIT",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/csv/local_prices.csv"));
    const rows = parseCsv(tailCsv(text, 2000));
    if (!rows.length || !("product" in rows[0])) throw new Error("unexpected local_prices.csv");
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      if (r.product !== "petrol") continue;
      const prev = latest.get(r.country);
      if (!prev || r.fetched_utc >= prev.fetched_utc) latest.set(r.country, r);
    }
    // Each run's snapshot carries the exchange rates (units per dollar) it was taken with.
    const run = [...latest.values()]
      .map((r) => r.run_id)
      .sort()
      .at(-1);
    if (!run) throw new Error("no petrol prices");
    const snapshot = await ctx.json(ctx.raw(this.repo, "main", `data/snapshots/${run}.json`));
    const fx: Record<string, number> = snapshot.fx_usd_rates?.rates ?? {};
    return compact(
      [...latest.values()].map((r) => {
        const local = num(r.price);
        const rate = fx[r.currency];
        const c = ctx.gaz.country(r.country);
        if (local === undefined || !rate || !c) return undefined;
        if (!(Date.now() - Date.parse(r.fetched_utc) < 14 * 86_400_000)) return undefined;
        const usd = Math.round((local / rate) * 100) / 100;
        return point(c.lon, c.lat, {
          title: `Petrol · ${c.name}`,
          value: usd,
          label: `$${usd.toFixed(2)}/L`,
          time: r.fetched_utc,
          url: `https://github.com/${this.repo}`,
          extra: { local_price: `${Math.round(local * 1000) / 1000} ${r.currency}/L`, source: r.source },
        });
      }),
    );
  },
});
