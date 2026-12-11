import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "puerto-rico-lake-levels",
  name: "Reservoir levels (Puerto Rico)",
  repo: "Gadi64/embalses-pr",
  category: "nature",
  theme: "weather",
  description: "The water surface height of a Puerto Rican reservoir, measured by the US Geological Survey.",
  unit: "feet of water elevation",
  color: "#2dd4bf",
  license: "unspecified",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "docs/data/predicciones.json"));
    if (!Array.isArray(index?.sitios)) throw new Error("predicciones.json: no sitios");
    const cutoff = Date.now() - 4 * 86_400_000;
    const out = await Promise.all(
      index.sitios.map(async (s: any) => {
        // About two days of hourly readings per reservoir.
        const rows = await ctx
          .json(ctx.raw(this.repo, "main", `docs/data/historial/${s.id}.json`))
          .catch(() => undefined);
        if (!Array.isArray(rows) || !rows.length) return undefined;
        const last = rows[rows.length - 1];
        const level = num(last.nivel);
        const when = Date.parse(`${String(last.t).replace(" ", "T")}-04:00`);
        if (level === undefined || !(when > cutoff)) return undefined;
        const change = Math.round((level - (num(rows[0].nivel) ?? level)) * 100) / 100;
        return point(s.lon, s.lat, {
          title: String(s.nombre).replace(/,? Pr$/, ""),
          value: level,
          label: `${level} ft`,
          time: new Date(when).toISOString(),
          url: `https://waterdata.usgs.gov/monitoring-location/${String(s.id).replace(/^s/, "")}/`,
          extra: { change_ft: change, since: String(rows[0].t) },
        });
      }),
    );
    return compact(out);
  },
});
