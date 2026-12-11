import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

const REPO = "mauforonda/unidades_educativas_bolivia";
/** 0.2° is about 20 km; Bolivia has far too many schools to draw each one. */
const SIZE = 0.2;

export default defineSource({
  id: "bolivia-schools",
  name: "Schools and pupils in Bolivia",
  repo: REPO,
  category: "society",
  theme: "culture",
  description: "The open schools in a square of about 20 km in Bolivia and the pupils enrolled at them this year.",
  unit: "pupils enrolled",
  color: "#ffd60a",
  license: "unspecified",
  async collect(ctx) {
    const [schools, flow] = await Promise.all([
      ctx.text(ctx.raw(REPO, "master", "unidades.csv")).then((t) => parseCsv(t, ",")),
      ctx.text(ctx.raw(REPO, "master", "flujo.csv")).then((t) => parseCsv(t, ",")),
    ]);
    if (!schools[0] || !("latitud" in schools[0]) || !flow[0] || !("inscritos" in flow[0])) {
      throw new Error("unidades/flujo: unexpected columns");
    }
    const year = flow
      .map((r) => r.gestion)
      .sort()
      .at(-1);
    const enrolled = new Map(flow.filter((r) => r.gestion === year).map((r) => [r.rue, num(r.inscritos) ?? 0]));
    const cells = new Map<string, { lon: number; lat: number; schools: number; pupils: number; names: string[] }>();
    for (const s of schools) {
      const lon = num(s.longitud);
      const lat = num(s.latitud);
      // Bolivia's bounding box, to drop mistyped coordinates.
      if (s.abierta !== "true" || lon === undefined || lat === undefined) continue;
      if (!(lon > -70 && lon < -57 && lat > -23.5 && lat < -9)) continue;
      const key = `${Math.floor(lat / SIZE)},${Math.floor(lon / SIZE)}`;
      const c = cells.get(key) ?? { lon: 0, lat: 0, schools: 0, pupils: 0, names: [] };
      c.lon += lon;
      c.lat += lat;
      c.schools++;
      c.pupils += enrolled.get(s.rue) ?? 0;
      if (c.names.length < 4) c.names.push(s.nombre);
      cells.set(key, c);
    }
    const out: GeoFeature[] = [];
    for (const c of cells.values()) {
      const f = point(c.lon / c.schools, c.lat / c.schools, {
        title: c.schools === 1 ? c.names[0] : `${c.schools} schools`,
        value: c.pupils,
        label: `${c.pupils.toLocaleString("en")} pupils`,
        extra: { schools: c.schools, pupils_enrolled: c.pupils, year: year ?? null, for_example: c.names.join(", ") },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
