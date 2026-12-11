import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "czech-ev-chargers",
  name: "Electric car chargers in Czechia",
  repo: "dundee/kdenabitev",
  category: "infrastructure",
  theme: "energy",
  description: "A public charging site for electric cars in Czechia, sized by its strongest plug.",
  unit: "kW",
  color: "#5dff9a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "web/public/data/stations.json"));
    const sites = d.sites as any[];
    return compact(
      sites.slice(0, 8000).map((s) => {
        const kw = num(s.maxKw) || undefined;
        return point(s.lon, s.lat, {
          title: `${s.opName || "Charger"}, ${s.city || "Czechia"}`,
          value: kw,
          label: kw ? `${kw} kW` : undefined,
          time: d.meta?.generated,
          extra: {
            charging_points: num(s.points) ?? null,
            plugs: [...new Set((s.conns ?? []).map((c: any) => c.t))].join(", "),
            opening_hours: s.hours ?? null,
          },
        });
      }),
    );
  },
});
