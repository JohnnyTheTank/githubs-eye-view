import { compact, defineSource, point } from "../lib/define.ts";

/** Grid size in degrees (about 11 km): one dot for the inspection centres close to each other. */
const CELL = 0.1;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export default defineSource({
  id: "france-inspection-prices",
  name: "Car inspection prices in France",
  repo: "Mottalib-10M/tarifcontroletechnique.fr",
  category: "society",
  theme: "economy",
  description:
    "Median price of the compulsory technical inspection of a petrol car at the test centres around a point in France.",
  unit: "€",
  color: "#4cc9f0",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/centres.json"));
    if (!d?.meta?.releve || !Array.isArray(d.c)) throw new Error("centres.json: unexpected format");
    if (!(Date.now() - Date.parse(d.meta.releve) < 60 * 86_400_000)) throw new Error(`stale: ${d.meta.releve}`);
    const cells = new Map<string, { prices: number[]; lat: number[]; lon: number[]; towns: Map<string, number> }>();
    // Row: [name, street, postcode, town, département, lat, lon, …, { e: [petrol price, …], … }]
    for (const [, , , town, , lat, lon, , , prices] of d.c) {
      const petrol = prices?.e?.[0];
      if (!(petrol > 20 && petrol < 300) || typeof lat !== "number" || typeof lon !== "number") continue;
      const key = `${Math.floor(lat / CELL)}|${Math.floor(lon / CELL)}`;
      const c = cells.get(key) ?? { prices: [], lat: [], lon: [], towns: new Map<string, number>() };
      c.prices.push(petrol);
      c.lat.push(lat);
      c.lon.push(lon);
      c.towns.set(town, (c.towns.get(town) ?? 0) + 1);
      cells.set(key, c);
    }
    const mean = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 1000) / 1000;
    return compact(
      [...cells.values()].map((c) => {
        const price = median(c.prices);
        const n = c.prices.length;
        const town = [...c.towns].sort((a, b) => b[1] - a[1])[0][0];
        return point(mean(c.lon), mean(c.lat), {
          title: n > 1 ? `${n} test centres around ${town}` : `Test centre in ${town}`,
          value: price,
          label: `${price} €`,
          time: `${d.meta.releve}T00:00:00Z`,
          url: d.meta.source,
          extra: { cheapest_eur: Math.min(...c.prices), dearest_eur: Math.max(...c.prices), centres: n },
        });
      }),
    );
  },
});
