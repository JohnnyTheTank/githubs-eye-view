import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

export default defineSource({
  id: "brazil-toll-road-traffic",
  name: "Brazilian toll road traffic",
  repo: "pricediscoveryblog-ops/br-toll-roads-fin-data",
  category: "transport",
  theme: "transit",
  description:
    "A privately run Brazilian toll highway, with the paying traffic its operator reported for the latest month.",
  unit: "toll-equivalent vehicles per month",
  style: "line",
  color: "#fff23d",
  license: "unspecified",
  async collect(ctx) {
    const [csv, geo] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "trafego_divulgado/trafego_concessionarias.csv")),
      ctx.json(ctx.raw(this.repo, "main", "geo/tracados.geojson")),
    ]);
    const latest = new Map<string, Record<string, string>>();
    for (const r of parseCsv(csv, ";")) {
      if (num(r.veic_eq) === undefined) continue;
      const old = latest.get(r.id_concessao);
      if (!old || r.mes > old.mes) latest.set(r.id_concessao, r);
    }
    // Operators that stopped reporting more than half a year ago are dropped.
    const cutoff = new Date(Date.now() - 200 * 86_400_000).toISOString().slice(0, 10);
    // The upstream KML conversion left a few stray vertices far outside Brazil: cut them out.
    const inBrazil = ([lon, lat]: number[]) => lon > -75 && lon < -34 && lat > -34 && lat < 6;
    const out: GeoFeature[] = [];
    for (const f of geo.features ?? []) {
      const p = f.properties;
      const t = latest.get(p.id_concessao);
      if (!t || t.mes < cutoff || !f.geometry) continue;
      const v = Math.round(num(t.veic_eq) as number);
      const parts: number[][][] =
        f.geometry.type === "MultiLineString" ? f.geometry.coordinates : [f.geometry.coordinates];
      const lines = parts.map((l) => l.filter(inBrazil)).filter((l) => l.length > 1);
      if (!lines.length) continue;
      out.push({
        type: "Feature",
        geometry: { type: "MultiLineString", coordinates: roundCoords(lines, 3) as [number, number][][] },
        properties: {
          title: /^[A-Z]{2,4}-\d/.test(p.rodovia)
            ? `${p.rodovia} (${p.uf}), ${t.nome_fonte}`
            : `${t.nome_fonte} (${p.uf})`,
          value: v,
          label: `${(v / 1e6).toFixed(1)} million`,
          time: t.mes,
          extra: { operator_group: t.grupo || null, month: t.mes.slice(0, 7), km: p.km_tracado ?? null },
        },
      });
    }
    return out;
  },
});
