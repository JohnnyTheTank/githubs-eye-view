import { compact, defineSource, num, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "colombia-rain-stations",
  name: "Rain gauges in Colombia",
  repo: "Estado-X/nino-colombia",
  category: "nature",
  theme: "weather",
  description: "Rain measured over the past seven days by an automatic station of Colombia's weather service IDEAM.",
  unit: "mm in 7 days",
  color: "#4cc9f0",
  license: "Data belongs to its publisher, source: IDEAM (check the source's terms); code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/estaciones.json"));
    if (!Array.isArray(d?.estaciones)) throw new Error("estaciones.json has no estaciones array");
    return compact(
      d.estaciones.map((s: any) => {
        const mm = num(s.lluvia7);
        if (mm === undefined || !s.reciente) return undefined;
        return point(s.lon, s.lat, {
          // Station names end in their numeric code: "LA CHORRERA [47075010]".
          title: String(s.nombre).replace(/\s*\[\d+\]$/, ""),
          value: mm,
          label: `${mm} mm / 7 days`,
          time: s.ultimaLluvia,
          extra: pick(s, ["municipio", "departamento", "lluvia30", "tmax7"]),
        });
      }),
    );
  },
});
