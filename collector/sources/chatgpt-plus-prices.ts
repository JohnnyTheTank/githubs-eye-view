import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "chatgpt-plus-prices",
  name: "ChatGPT Plus price by country",
  repo: "cventuresza-tech/puley-price-index",
  category: "society",
  theme: "economy",
  description: "Monthly App Store price of a ChatGPT Plus subscription in each country, converted to US dollars.",
  unit: "USD / month",
  color: "#10a37f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest/apps/chatgpt.json"));
    const key = d.headline?.key ?? "chatgpt-plus";
    const plan = (d.plans ?? []).find((p: any) => p.key === key && p.period === "month") ?? d.plans?.[0];
    if (!plan || !Array.isArray(plan.rows)) throw new Error("no plan rows in chatgpt.json");
    return compact(
      plan.rows.map((r: any) => {
        const c = ctx.gaz.country(r.cc);
        const usd = r.usd_per_month ?? r.usd;
        if (!c || typeof usd !== "number") return undefined;
        return point(c.lon, c.lat, {
          title: `${plan.name} in ${r.country ?? c.name}`,
          value: usd,
          label: `$${usd.toFixed(2)} / month`,
          time: d.collected ? `${d.collected}T00:00:00Z` : undefined,
          extra: {
            local_price: r.price_text ?? null,
            vs_us_pct: r.vs_us_pct ?? null,
            rank_cheapest: r.rank ?? null,
            feels_like_usd: r.feels_like_usd ?? null,
            income_group: r.income ?? null,
          },
        });
      }),
    );
  },
});
