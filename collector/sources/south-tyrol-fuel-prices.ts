import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "south-tyrol-fuel-prices",
  name: "Fuel prices in South Tyrol",
  repo: "suedtirolfinder/spritpreise-suedtirol",
  category: "society",
  theme: "economy",
  description: "Today's petrol and diesel prices at a filling station in South Tyrol, Italy.",
  unit: "€/litre petrol",
  color: "#ff9ecf",
  license: "unspecified",
  async collect(ctx) {
    const state = await ctx.json(ctx.raw(this.repo, "main", "spritpreise_stand.json"));
    if (!(Date.now() - Date.parse(state.stand) < 14 * 86_400_000)) throw new Error("fuel prices are stale");
    const stations = await ctx.json<any[]>(ctx.raw(this.repo, "main", "spritpreise_bz.json"));
    if (!Array.isArray(stations)) throw new Error("spritpreise_bz.json: expected an array");
    return compact(
      stations.map((s) => {
        const prices = s.prices ?? {};
        const petrol = num(prices["Benzina (Self)"] ?? prices["Benzina (Servito)"]);
        const diesel = num(prices["Gasolio (Self)"] ?? prices["Gasolio (Servito)"]);
        if (petrol === undefined && diesel === undefined) return undefined;
        // Station names are often the owner's own name, so brand and town are enough.
        return point(s.lon, s.lat, {
          title: `${s.brand}, ${s.city}`,
          value: petrol,
          label: petrol !== undefined ? `€${petrol.toFixed(3)} petrol` : `€${diesel?.toFixed(3)} diesel`,
          time: state.stand,
          url: `https://github.com/${this.repo}`,
          extra: { petrol_eur: petrol ?? null, diesel_eur: diesel ?? null },
        });
      }),
    );
  },
});
