import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "gogoro-swap-stations",
  name: "Scooter battery swap stations (Gogoro, Taiwan)",
  repo: "ppap50/gogoro-map",
  category: "infrastructure",
  theme: "energy",
  description:
    "A station in Taiwan where riders of Gogoro electric scooters exchange empty batteries for charged ones.",
  color: "#4ade80",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "stations.json"));
    if (!Array.isArray(d.data)) throw new Error("stations.json: no data array");
    return compact(
      (d.data as any[]).map((s) =>
        point(s.lng, s.lat, {
          title: s.name,
          key: s.id,
          extra: { address: s.address ?? null, opening_hours: s.availableTime ?? null },
        }),
      ),
    );
  },
});
