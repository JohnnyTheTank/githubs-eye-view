import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "spain-france-satellite-fires",
  name: "Fires seen by satellite (Spain, France)",
  repo: "Asensio94/vigia-incendios",
  category: "nature",
  theme: "hazards",
  description: "A cluster of VIIRS satellite fire detections in Spain or France seen in the past three days.",
  unit: "fire radiative power, MW",
  color: "#ff5722",
  license:
    "NASA FIRMS (LANCE/ESDIS), free use with attribution; burnt areas EFFIS, © European Union; © OpenStreetMap contributors (ODbL); code MIT",
  async collect(ctx) {
    const [es, fr] = await Promise.all(
      ["data/incendios.json", "data/fr/incendios.json"].map((p) => ctx.json(ctx.raw(this.repo, "main", p))),
    );
    if (!Array.isArray(es?.incendios) || !Array.isArray(fr?.incendios)) throw new Error("unexpected file format");
    const cutoff = new Date(Date.now() - 3 * 86_400_000).toISOString();
    return compact(
      [...es.incendios, ...fr.incendios]
        .filter((f: any) => f.ultima >= cutoff.slice(0, 16))
        .map((f: any) => {
          const place = f.lugar ?? {};
          const name = [place.municipio, place.provincia ?? place.departamento].filter(Boolean).join(", ");
          return point(f.centro?.[0], f.centro?.[1], {
            title: name || "Satellite fire detection",
            value: num(f.frp_total),
            label: `${f.n_focos} detection${f.n_focos === 1 ? "" : "s"}, about ${f.ha_focos} ha`,
            time: f.ultima,
            extra: {
              first_seen: f.primera,
              region: place.comunidad ?? place.region ?? null,
              satellite_passes: f.pasadas ?? null,
              peak_power_mw: num(f.frp_max) ?? null,
              protected_sites_touched: f.natura?.length ?? 0,
            },
          });
        }),
    );
  },
});
