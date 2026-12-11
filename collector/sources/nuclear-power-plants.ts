import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nuclear-power-plants",
  name: "Nuclear power plants",
  repo: "louisgagnon/nuclear-power-plants-worldwide",
  category: "infrastructure",
  theme: "energy",
  description: "A commercial nuclear power plant: operating, under construction, planned or shut down.",
  unit: "MW",
  color: "#b6ff00",
  // Compiled from Wikipedia (CC BY-SA) according to the file; the repository has no licence file.
  license: "unspecified",
  async collect(ctx) {
    const url = ctx.raw(this.repo, "main", "plants.json");
    const d = await ctx.json(url);
    if (!Array.isArray(d?.plants)) throw new Error("plants.json: no plants");
    return compact(
      d.plants.map((p: any) => {
        // 0 means no capacity is listed.
        const mw = num(p.capacity_mw) || undefined;
        return point(p.lng, p.lat, {
          title: p.name,
          value: mw,
          label: p.primary_status,
          url: "https://github.com/louisgagnon/nuclear-power-plants-worldwide",
          extra: {
            country: p.country,
            status: p.status_summary || p.primary_status,
            reactors: p.units,
            reactor_types: p.types || null,
            capacity_mw: mw ?? null,
            operator: p.operator || null,
            first_power: p.first_commercial ?? null,
            position: p.coord_approx ? "approximate" : "plant site",
          },
        });
      }),
    );
  },
});
