import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "colombia-fire-hotspots",
  name: "Fire hotspots in Colombia",
  repo: "Estado-X/nino-colombia",
  category: "nature",
  theme: "hazards",
  description: "A heat source in Colombia seen by NASA's VIIRS satellite sensor in the past 24 hours.",
  unit: "MW fire radiative power",
  color: "#ff5400",
  license: "Data belongs to its publisher, source: NASA FIRMS (check the source's terms); code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/incendios.json"));
    if (d?.sinDatos || !Array.isArray(d?.focos)) throw new Error("incendios.json has no hotspots");
    return compact(
      d.focos.map((f: any) => {
        const frp = num(f.frp);
        const hhmm = String(f.hora ?? "").padStart(4, "0");
        return point(f.lon, f.lat, {
          title: "Fire hotspot",
          value: frp,
          label: frp === undefined ? undefined : `${frp} MW`,
          time: `${f.fecha}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00Z`,
          extra: { confidence: f.confianza ?? null, satellite: d.satelite ?? null },
        });
      }),
    );
  },
});
