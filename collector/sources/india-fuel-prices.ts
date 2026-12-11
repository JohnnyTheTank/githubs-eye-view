import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "india-fuel-prices",
  name: "Fuel prices in Indian cities",
  repo: "nitishok/fuel-price-map",
  category: "society",
  theme: "economy",
  description: "Today's pump price of a litre of petrol in an Indian city.",
  unit: "₹/litre",
  color: "#ff7ac8",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data.json"));
    if (!Array.isArray(d.cities)) throw new Error("data.json: no cities");
    if (!(Date.now() - Date.parse(d.lastUpdated) < 14 * 86_400_000)) throw new Error("data.json is stale");
    return compact(
      (d.cities as any[]).map((c) => {
        // "reference" cities copy a neighbour's price; only keep prices quoted for the city itself.
        // Equal petrol and diesel prices are an upstream parsing slip.
        if (!c.priceUpdated || c.priceBasis === "reference" || c.petrol === c.diesel) return undefined;
        return point(c.lng, c.lat, {
          title: `${c.name}, ${c.state}`,
          value: c.petrol,
          label: `₹${c.petrol} petrol`,
          time: d.lastUpdated,
          url: `https://github.com/${this.repo}`,
          extra: pick({ diesel_inr: c.diesel, cng_inr: c.cng }, ["diesel_inr", "cng_inr"]),
        });
      }),
    );
  },
});
