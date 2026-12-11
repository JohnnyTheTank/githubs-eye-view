import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "cdmx-fuel-prices",
  name: "Mexico City fuel prices",
  repo: "ChumBucket-kitty/PreciosGasolina_CDMX",
  category: "society",
  theme: "economy",
  description: "Current price of regular petrol at each filling station in Mexico City, from the energy regulator.",
  unit: "MXN/litre",
  color: "#ff9100",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "gas_api_cdmx.json"));
    if (!Array.isArray(d.results)) throw new Error("gas_api_cdmx.json has no results");
    // "2026-12-09 22:49:44", Mexico City time (UTC−6, no daylight saving since 2022).
    const upd = d._resumen_rapido?.ultima_actualizacion;
    const time = upd ? new Date(`${upd.replace(" ", "T")}-06:00`).toISOString() : undefined;
    return compact(
      d.results.map((s: any) => {
        const reg = s.precios?.regular;
        return point(s.coords?.lon, s.coords?.lat, {
          title: s.nombre,
          value: typeof reg === "number" ? reg : undefined,
          label: typeof reg === "number" ? `$${reg.toFixed(2)} regular` : undefined,
          time,
          extra: {
            regular_mxn: reg ?? null,
            premium_mxn: s.precios?.premium ?? null,
            diesel_mxn: s.precios?.diesel ?? null,
            permit: s.cre_id ?? null,
          },
        });
      }),
    );
  },
});
