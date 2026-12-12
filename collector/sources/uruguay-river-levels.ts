import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "uruguay-river-levels",
  name: "River levels (Uruguay)",
  repo: "nicoseijas/cauce",
  category: "nature",
  theme: "weather",
  description:
    "A river, lagoon or coastal gauge in or next to Uruguay with a water level observed in the last three days.",
  unit: "m above the gauge's zero",
  color: "#5ad1ff",
  // The code is MIT; the Uruguayan government data is published under odc-uy (README).
  license:
    "Data under its sources' licences (attribution required): DINAGUA and INUMET (odc-uy); UTE, SOHMA, Prefectura Naval / INA, ANA and Salto Grande (no licence stated); code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "web/public/data/estado_actual.json"));
    if (!Array.isArray(d.estaciones)) throw new Error("estado_actual.json: no stations");
    const all = [d.estaciones, d.ina?.estaciones, d.ana?.estaciones, d.sohma?.estaciones].flatMap((x) => x ?? []);
    const out = compact(
      all.map((s: any) => {
        const level = num(s.nivel);
        const time = s.nivel_fecha ?? s.fecha;
        // The pipeline's own check rejects impossible values and jumps; old readings are filtered here.
        if (level === undefined || s.qc_nivel?.estado !== "ok" || s.clasificacion !== "observado") return undefined;
        if (!(Date.now() - Date.parse(time) < 3 * 86_400_000)) return undefined;
        return point(s.lon, s.lat, {
          title: [s.curso, s.nombre].filter(Boolean).join(" at "),
          value: level,
          label: `${level.toFixed(2)} m`,
          time: new Date(time).toISOString(),
          url: "https://nicoseijas.github.io/cauce/",
          extra: {
            operator: s.fuente ?? null,
            // The river flow in the file is often years older than the level, so it is only shown when recent.
            flow_m3s: Date.now() - Date.parse(s.caudal_fecha) < 3 * 86_400_000 ? (num(s.caudal) ?? null) : null,
            alert_level_m: num(s.alerta) ?? null,
            evacuation_level_m: num(s.evacuacion) ?? null,
          },
        });
      }),
    );
    if (out.length < 10) throw new Error(`only ${out.length} fresh gauges`);
    return out;
  },
});
