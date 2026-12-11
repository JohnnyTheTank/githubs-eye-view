import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "portugal-fuel-prices",
  name: "Portugal fuel prices",
  repo: "luisalvesntc-hub/gas-prices-finder",
  category: "society",
  theme: "economy",
  description: "Current price of 95-octane petrol at each filling station in Portugal.",
  unit: "€/litre",
  color: "#00c853",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("stations.json has no stations");
    return compact(
      d.stations.map((s: any) => {
        const p = s.prices ?? {};
        const v = p.gas95 ?? undefined;
        return point(s.lng, s.lat, {
          title: s.name,
          value: v,
          label: v !== undefined ? `€${v.toFixed(3)} petrol 95` : undefined,
          // "2026-12-07 13:50" is Lisbon local time.
          time: s.updated ? new Date(`${s.updated.replace(" ", "T")}:00Z`).toISOString() : undefined,
          extra: {
            ...pick(s, ["brand", "municipality"]),
            ...pick(p, ["gas95", "gas98", "diesel", "gpl"]),
          },
        });
      }),
    );
  },
});
