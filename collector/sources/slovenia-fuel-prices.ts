import { compact, defineSource, type GeoFeature, num, point } from "../lib/define.ts";

export default defineSource({
  id: "slovenia-fuel-prices",
  name: "Slovenia fuel prices",
  repo: "stefanb/goriva-data",
  category: "society",
  theme: "economy",
  description: "Current price of 95-octane petrol at a Slovenian filling station (goriva.si).",
  unit: "€/litre",
  color: "#ffe066",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "master", "data/search.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("search.geojson: no features");
    const out = compact<GeoFeature>(
      fc.features.map((f: any) => {
        const p = f.properties;
        const petrol = num(p.price_95);
        const diesel = num(p.price_dizel);
        if (petrol === undefined || petrol < 0.5 || petrol > 4) return undefined;
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: String(p.name),
          value: petrol,
          label: `€${petrol.toFixed(3)} petrol`,
          url: "https://goriva.si/",
          extra: { diesel: diesel ?? null, lpg: num(p["price_avtoplin-lpg"]) ?? null, chain: p.franchise_name ?? null },
        });
      }),
    );
    if (out.length < 200) throw new Error(`only ${out.length} stations`);
    return out;
  },
});
