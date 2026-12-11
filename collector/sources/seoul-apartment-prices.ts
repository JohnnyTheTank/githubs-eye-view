import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "seoul-apartment-prices",
  name: "Apartment prices in Seoul",
  repo: "sojw/seoul-apt-dashboard",
  category: "society",
  theme: "economy",
  description:
    "An apartment complex in Seoul and its price per square metre, based on officially registered sales of the past year.",
  unit: "million KRW per m²",
  color: "#f6c453",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data.json"));
    const fields: string[] = d.complex_fields ?? [];
    const col = (name: string) => {
      const i = fields.indexOf(name);
      if (i < 0) throw new Error(`data.json: column ${name} missing`);
      return i;
    };
    const [name, gu, households, built, trades, last, ppm, basis, lat, lng] = [
      "name",
      "gu",
      "households",
      "approved_year",
      "trades",
      "last_trade",
      "ppm",
      "basis",
      "lat",
      "lng",
    ].map(col);
    if (Date.now() - Date.parse(d.as_of) > 14 * 86_400_000) throw new Error("price data is stale");
    return compact(
      // Only prices measured from sales; the rest are the upstream's estimates.
      (d.complexes as any[][])
        .filter((c) => c[basis] === "trade" && c[ppm] > 0)
        .map((c) => {
          // ppm is in units of 10,000 won.
          const price = Math.round(c[ppm]) / 100;
          return point(c[lng], c[lat], {
            title: c[name],
            value: price,
            label: `₩${price.toFixed(1)}M per m²`,
            time: c[last] ?? d.as_of,
            extra: {
              district: c[gu],
              homes: c[households] || null,
              built: c[built],
              sales_counted: c[trades],
              last_sale: c[last],
            },
          });
        }),
    );
  },
});
