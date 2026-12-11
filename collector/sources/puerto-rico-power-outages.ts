import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "puerto-rico-power-outages",
  name: "Puerto Rico power outages",
  repo: "vangiemp04/alerta-apagones",
  category: "infrastructure",
  theme: "energy",
  description: "Customers without power in one of the seven operating regions of Puerto Rico's grid operator LUMA.",
  unit: "customers without power",
  color: "#ffc233",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "estado.json"));
    if (!d.regiones) throw new Error("estado.json: no regiones");
    // "12/10/2026 06:15 AM", Atlantic Standard Time.
    const time = new Date(`${d.timestamp} GMT-0400`);
    if (!(Date.now() - time.getTime() < 3 * 86_400_000)) throw new Error(`stale: ${d.timestamp}`);
    return compact(
      Object.entries(d.regiones as Record<string, any>).map(([region, r]) => {
        const name = region.toLowerCase().replace(/(^| )\w/g, (c) => c.toUpperCase());
        const at = ctx.gaz.city(name, "PR");
        const total = num(r.total);
        if (!at || total === undefined) return undefined;
        return point(at.lon, at.lat, {
          title: `${name} region, Puerto Rico`,
          value: total,
          label: `${total} customers`,
          time: time.toISOString(),
          url: "https://miluma.lumapr.com/outages",
          extra: { unplanned: num(r.averia) ?? null, planned: num(r.planificados) ?? null },
        });
      }),
    );
  },
});
