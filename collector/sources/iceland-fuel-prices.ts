import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "iceland-fuel-prices",
  name: "Iceland fuel prices",
  repo: "gasvaktin/gasvaktin",
  category: "society",
  theme: "economy",
  description: "Current price of 95-octane petrol at every filling station in Iceland.",
  unit: "ISK/litre",
  color: "#e040fb",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "master", "vaktin/gas.min.json"));
    if (!Array.isArray(d.stations)) throw new Error("gas.min.json has no stations");
    return compact(
      d.stations.map((s: any) =>
        point(s.geo?.lon, s.geo?.lat, {
          title: `${s.company} ${s.name}`,
          value: s.bensin95 ?? undefined,
          label: s.bensin95 != null ? `${s.bensin95} ISK/l petrol` : undefined,
          extra: pick(s, ["company", "bensin95", "bensin95_discount", "diesel", "diesel_discount"]),
        }),
      ),
    );
  },
});
