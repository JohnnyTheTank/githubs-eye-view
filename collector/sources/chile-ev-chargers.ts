import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "chile-ev-chargers",
  name: "Public EV chargers in Chile",
  repo: "rsalcedocampino/observatorio",
  category: "infrastructure",
  theme: "energy",
  description: "A public electric-car charging site in Chile, sized by its power, with its latest reported state.",
  unit: "kW",
  color: "#00ffb3",
  license: "unspecified",
  async collect(ctx) {
    const js = await ctx.text(ctx.raw(this.repo, "main", "data/mapa_carga.js"));
    // A script that assigns one JSON object to window.PW_DATA.mapa_carga.
    const start = js.indexOf("window.PW_DATA.mapa_carga");
    const open = js.indexOf("{", js.indexOf("=", start));
    const close = js.lastIndexOf("}");
    if (start < 0 || open < 0) throw new Error("mapa_carga.js: unexpected format");
    const d = JSON.parse(js.slice(open, close + 1));
    if (!Array.isArray(d.carga)) throw new Error("mapa_carga.js: no carga array");
    return compact(
      d.carga.map((c: any) => {
        const kw = num(c.kw);
        // Station names are free text typed by operators, so operator and district are shown instead.
        return point(c.lon, c.lat, {
          title: `${c.op || "Charging site"}, ${c.com}`,
          value: kw,
          label: kw !== undefined ? `${kw} kW` : undefined,
          time: String(d.generado ?? "").slice(0, 10) || undefined,
          extra: {
            state: c.est ?? null,
            connectors: c.nc ?? null,
            current: c.cor ?? null,
            plug_types: c.tipos ?? null,
            region: c.reg ?? null,
          },
        });
      }),
    );
  },
});
