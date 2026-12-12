import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "mauritius-reservoirs",
  name: "Reservoir levels in Mauritius",
  repo: "MrSunshyne/mauritius-dataset-reservoirs",
  category: "nature",
  theme: "weather",
  description: "How full a reservoir in Mauritius is, from the latest Water Resources Commission bulletin.",
  unit: "% full",
  color: "#38bdf8",
  license: "Figures belong to the Water Resources Commission of Mauritius; code MIT",
  async collect(ctx) {
    const data = await ctx.json<{ reservoirs: any[] }>(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(data.reservoirs) || !data.reservoirs.length) throw new Error("latest.json: no reservoirs");
    return compact(
      data.reservoirs.map((r) => {
        const pct = num(r.percent);
        if (pct === undefined) return undefined;
        return point(r.lon, r.lat, {
          title: r.name,
          value: pct,
          label: `${pct}%`,
          time: r.as_of ? new Date(r.as_of).toISOString() : undefined,
          url: r.source,
          extra: {
            district: r.district ?? null,
            capacity_mcm: num(r.capacity_mm3) ?? null,
            volume_mcm: num(r.volume_mm3) ?? null,
            purpose: r.purpose ?? null,
            observed: r.as_of ?? null,
          },
        });
      }),
    );
  },
});
