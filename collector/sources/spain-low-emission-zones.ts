import { compact, defineSource, point } from "../lib/define.ts";

/** City centres (from map knowledge): the files carry no position, and "Salamanca" is also a Madrid district. */
const CITIES: Record<string, [number, number]> = {
  "a-coruna": [-8.396, 43.371],
  albacete: [-1.856, 38.994],
  alicante: [-0.482, 38.345],
  almeria: [-2.46, 36.838],
  barcelona: [2.17, 41.387],
  bilbao: [-2.935, 43.263],
  burgos: [-3.702, 42.341],
  cadiz: [-6.292, 36.529],
  cartagena: [-0.984, 37.602],
  castellon: [-0.037, 39.986],
  cordoba: [-4.779, 37.888],
  elche: [-0.701, 38.265],
  getafe: [-3.731, 40.306],
  girona: [2.825, 41.983],
  granada: [-3.599, 37.177],
  hospitalet: [2.1, 41.36],
  jerez: [-6.136, 36.687],
  leon: [-5.57, 42.599],
  lleida: [0.622, 41.617],
  madrid: [-3.704, 40.417],
  malaga: [-4.42, 36.72],
  oviedo: [-5.845, 43.36],
  palma: [2.65, 39.57],
  pamplona: [-1.644, 42.817],
  sabadell: [2.108, 41.546],
  salamanca: [-5.664, 40.965],
  "san-sebastian": [-1.981, 43.318],
  "sant-cugat": [2.086, 41.471],
  "santa-cruz-de-tenerife": [-16.255, 28.468],
  santander: [-3.805, 43.462],
  sevilla: [-5.994, 37.389],
  tarragona: [1.245, 41.119],
  terrassa: [2.009, 41.563],
  valencia: [-0.376, 39.47],
  valladolid: [-4.724, 41.652],
  vigo: [-8.723, 42.233],
  "vitoria-gasteiz": [-2.673, 42.847],
  zaragoza: [-0.877, 41.656],
};

const STATUS: Record<string, string> = {
  sanciona: "in force, fines issued",
  informativa: "information phase, no fines yet",
  aprobada: "approved, not yet applied",
  suspendida: "suspended",
};

export default defineSource({
  id: "spain-low-emission-zones",
  name: "Low emission zones in Spain",
  repo: "Mottalib-10M/etiquetazbe.es",
  category: "society",
  theme: "environment",
  description: "A Spanish city's low emission zone (ZBE), where cars are let in according to their emissions sticker.",
  color: "#80ed99",
  license: "unspecified",
  cadence: "yearly",
  async collect(ctx) {
    const files = await ctx.listDir(this.repo, "main", "src/data/zbe");
    const cities = await Promise.all(
      files.filter((f) => f.name.endsWith(".json")).map((f) => ctx.json(ctx.raw(this.repo, "main", f.path))),
    );
    return compact(
      cities.map((c: any) => {
        const at = CITIES[c.slug];
        if (!at) return undefined;
        const zones: any[] = c.zonas ?? [];
        const status = STATUS[c.estado] ?? String(c.estado).replaceAll("_", " ");
        const area = zones.reduce((n, z) => n + (Number(z.superficie_ha) || 0), 0);
        return point(at[0], at[1], {
          title: c.nombre,
          label: status,
          extra: {
            status,
            zones: zones.map((z) => z.nombre).join(", ") || null,
            area_ha: area || null,
            region: c.ccaa ?? null,
          },
        });
      }),
    );
  },
});
