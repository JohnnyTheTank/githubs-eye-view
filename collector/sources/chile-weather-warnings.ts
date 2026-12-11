import { defineSource, type GeoFeature, pick } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

const KIND: Record<string, string> = {
  Viento: "Wind",
  "Tormentas Eléctricas": "Thunderstorms",
  "Nubes Convectivas Tornádicas": "Tornado-prone storm clouds",
  Precipitaciones: "Heavy precipitation",
  Nevadas: "Snowfall",
};

const MONTHS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");

/** The texts are HTML-escaped Spanish ("El&eacute;ctricas"). */
function decodeAccents(s: string): string {
  return s.replace(/&([aeiouAEIOU])acute;/g, (_, c) => `${c}́`.normalize("NFC")).replace(/&ntilde;/g, "ñ");
}

/** "la tarde del viernes 11 de diciembre del 2026" → "2026-12-11". */
function esDate(s: string): string | undefined {
  const m = /(\d{1,2}) de (\p{L}+) del? (\d{4})/u.exec(s);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) + 1 : 0;
  return m && month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}` : undefined;
}

export default defineSource({
  id: "chile-weather-warnings",
  name: "Weather warnings (Chile)",
  repo: "FranSENAPRED/dmc-alertas-geojson",
  category: "nature",
  theme: "weather",
  description: "A zone of Chile under a notice, alert or alarm of the national weather service (DMC).",
  unit: "1 = notice, 2 = alert, 3 = alarm",
  style: "fill",
  color: "#ff5fd2",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/eventos_AAA.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("eventos_AAA.geojson: no features");
    const levels: Record<string, number> = { Aviso: 1, Alerta: 2, Alarma: 3 };
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const out: GeoFeature[] = [];
    for (const f of fc.features) {
      const p = f.properties;
      const type = f.geometry?.type;
      if (type !== "Polygon" && type !== "MultiPolygon") continue;
      const until = esDate(decodeAccents(String(p.hasta ?? "")));
      if (until && until < yesterday) continue;
      const phenomenon = decodeAccents(String(p.fenomeno ?? ""));
      out.push({
        type: "Feature",
        geometry: { type, coordinates: roundCoords(f.geometry.coordinates, 3) } as GeoFeature["geometry"],
        properties: {
          title: `${KIND[phenomenon] ?? phenomenon}: ${String(p.region_zona ?? "")
            .replace(/^\d+_/, "")
            .replace(/_/g, " ")}`,
          value: levels[p.tipo],
          label: `${p.tipo} · ${KIND[phenomenon] ?? phenomenon}`,
          time: esDate(decodeAccents(String(p.emision ?? ""))),
          url: "https://www.meteochile.gob.cl/PortalDMC-web/index.xhtml",
          extra: pick({ region: p.region, valid_until: until, code: p.codigoMeteo }, ["region", "valid_until", "code"]),
        },
      });
    }
    return out;
  },
});
