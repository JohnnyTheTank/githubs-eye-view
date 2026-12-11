import { compact, defineSource, point } from "../lib/define.ts";

// City of each central bank's head office.
const SEATS: Record<string, { city: string; at: [number, number] }> = {
  fed: { city: "Washington, D.C.", at: [-77.046, 38.893] },
  ecb: { city: "Frankfurt am Main", at: [8.703, 50.109] },
  boe: { city: "London", at: [-0.089, 51.514] },
  boj: { city: "Tokyo", at: [139.772, 35.686] },
  boc: { city: "Ottawa", at: [-75.703, 45.421] },
  rba: { city: "Sydney", at: [151.212, -33.868] },
  rbnz: { city: "Wellington", at: [174.776, -41.279] },
  snb: { city: "Bern", at: [7.444, 46.947] },
  norges: { city: "Oslo", at: [10.742, 59.909] },
  riksbank: { city: "Stockholm", at: [18.064, 59.329] },
};

export default defineSource({
  id: "central-bank-rates",
  name: "Central bank interest rates",
  repo: "Interest-Rate-Decision/central-bank-interest-rates",
  category: "society",
  theme: "economy",
  description: "The policy interest rate of a major central bank, with its next decision date.",
  unit: "%",
  color: "#c6ff00",
  // data/ may be reused with a visible link to interestratedecision.com (LICENSE.md).
  license: "attribution (interestratedecision.com)",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/rates.json"));
    if (!Array.isArray(d?.rates)) throw new Error("rates.json: no rates");
    if (!(Date.now() - Date.parse(d.asOf) < 14 * 86_400_000)) throw new Error(`stale: ${d.asOf}`);
    return compact(
      d.rates.map((r: any) => {
        const seat = SEATS[r.bank];
        if (!seat || typeof r.rate !== "number") return undefined;
        const range = typeof r.rangeLow === "number" ? `${r.rangeLow}–${r.rate}%` : `${r.rate}%`;
        return point(seat.at[0], seat.at[1], {
          title: r.name,
          value: r.rate,
          label: range,
          time: d.asOf,
          url: r.page,
          extra: {
            rate: r.rateName,
            last_change: r.lastChange?.slice(0, 10) ?? null,
            next_decision: r.nextDecision?.slice(0, 10) ?? null,
            source: "InterestRateDecision.com",
          },
        });
      }),
    );
  },
});
