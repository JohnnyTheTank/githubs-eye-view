import { compact, defineSource, point } from "../lib/define.ts";

// Territories without residents; the price list carries a default US dollar price for them.
const UNINHABITED = new Set(["AQ", "BV", "GS", "HM", "IO", "TF", "UM"]);

export default defineSource({
  id: "netflix-prices",
  name: "Netflix price by country",
  repo: "tompec/netflix-prices",
  category: "society",
  theme: "economy",
  description: "Monthly price of the Netflix Standard plan in a country, converted to US dollars.",
  unit: "USD per month",
  color: "#ff2d55",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const files = await ctx.listDir(this.repo, "main", "data");
    const last = files.filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f.name)).at(-1);
    if (!last) throw new Error("no dated price file");
    const date = last.name.slice(0, 10);
    if (!(Date.now() - Date.parse(date) < 60 * 86_400_000)) throw new Error(`stale: ${date}`);
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", last.path));
    if (!Array.isArray(rows)) throw new Error(`${last.name}: not a list`);
    return compact(
      rows.map((r) => {
        const c = ctx.gaz.country(r.country_code);
        const plan = (name: string) => r.plans?.find((p: any) => p.name === name);
        const std = plan("standard");
        if (!c || UNINHABITED.has(r.country_code) || typeof std?.price_usd !== "number") return undefined;
        return point(c.lon, c.lat, {
          title: c.name,
          value: std.price_usd,
          label: `$${std.price_usd.toFixed(2)}`,
          time: `${date}T12:00:00Z`,
          url: `https://github.com/${this.repo}`,
          extra: {
            standard_local: `${std.price} ${r.currency}`,
            basic_usd: plan("basic")?.price_usd ?? null,
            premium_usd: plan("premium")?.price_usd ?? null,
            with_ads_usd: plan("standard_with_ads")?.price_usd ?? null,
          },
        });
      }),
    );
  },
});
