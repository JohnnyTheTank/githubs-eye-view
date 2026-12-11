import { compact, defineSource, type GeoFeature, num, point } from "../lib/define.ts";

export default defineSource({
  id: "chile-fuel-prices",
  name: "Chile fuel prices",
  repo: "JorgeUrra/bencina-conveniente-data",
  category: "society",
  theme: "economy",
  description: "Current 93-octane petrol price at a Chilean filling station, from the energy commission's feed.",
  unit: "CLP/litre",
  color: "#ff8f6b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/estaciones.json"));
    if (!Array.isArray(d.data)) throw new Error("estaciones.json: no data");
    const out = compact<GeoFeature>(
      d.data.map((s: any) => {
        const p = s.precios?.["93"];
        const price = num(p?.precio);
        if (price === undefined || price < 500 || price > 4000) return undefined;
        const time = `${p.fecha_actualizacion}T${p.hora_actualizacion}-03:00`;
        if (!(Date.now() - Date.parse(time) < 21 * 86_400_000)) return undefined;
        const u = s.ubicacion ?? {};
        return point(u.longitud, u.latitud, {
          title: `${s.distribuidor?.marca ?? "Station"}, ${u.nombre_comuna}`,
          value: price,
          label: `$${Math.round(price)} CLP (93)`,
          time,
          url: "https://www.bencinaenlinea.cl/",
          extra: {
            diesel: num(s.precios?.DI?.precio) ?? null,
            petrol_97: num(s.precios?.["97"]?.precio) ?? null,
            region: u.nombre_region ?? null,
          },
        });
      }),
    );
    if (out.length < 300) throw new Error(`only ${out.length} fresh prices`);
    return out;
  },
});
