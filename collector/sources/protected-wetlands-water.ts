import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Approximate centres of the monitored Natura 2000 wetlands (the repo lists them in humedales/sites.py). */
const SITES: Record<string, [name: string, lon: number, lat: number]> = {
  donana: ["Doñana", -6.42, 36.98],
  "mar-menor": ["Mar Menor", -0.79, 37.72],
  "tablas-daimiel": ["Tablas de Daimiel", -3.7, 39.14],
  "albufera-valencia": ["L'Albufera de València", -0.35, 39.33],
  "fuente-piedra": ["Laguna de Fuente de Piedra", -4.76, 37.11],
  gallocanta: ["Laguna de Gallocanta", -1.5, 40.97],
  camargue: ["Camargue", 4.55, 43.5],
  "marais-poitevin": ["Marais Poitevin", -0.75, 46.32],
  brenne: ["Grande Brenne", 1.22, 46.75],
  "lac-du-der": ["Lac du Der-Chantecoq", 4.75, 48.57],
  "grand-lieu": ["Lac de Grand-Lieu", -1.67, 47.09],
  dombes: ["La Dombes", 5.03, 45.97],
};

export default defineSource({
  id: "protected-wetlands-water",
  name: "Water in protected wetlands (Spain, France)",
  repo: "Asensio94/vigilancia-humedales",
  category: "nature",
  theme: "environment",
  description: "Hectares of open water that the latest clear satellite pass saw in a protected wetland.",
  unit: "hectares of water",
  color: "#35e0c8",
  license:
    "Data under its sources' licences: Copernicus Sentinel-2, European Environment Agency (Natura 2000), OpenStreetMap coastline (ODbL), ICTS-Doñana (CC BY 4.0); code MIT",
  async collect(ctx) {
    const out = await Promise.all(
      Object.entries(SITES).map(async ([slug, [name, lon, lat]]) => {
        const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", `data/series/${slug}.csv`)), ",");
        if (!rows[0] || !("water_ha" in rows[0]) || !("quality" in rows[0])) {
          throw new Error(`${slug}.csv: unexpected columns`);
        }
        const row = rows.filter((r) => r.quality === "ok").at(-1);
        const water = num(row?.water_ha);
        // A site without a clear picture for three months is left out.
        if (!row || water === undefined || Date.now() - Date.parse(row.date) > 90 * 86_400_000) return undefined;
        return point(lon, lat, {
          title: name,
          value: Math.round(water),
          label: `${Math.round(water).toLocaleString("en-US")} ha water`,
          time: `${row.date}T12:00:00Z`,
          url: "https://asensio94.github.io/vigilancia-humedales/",
          extra: {
            water_ha: Math.round(water),
            share_of_site: num(row.water_frac) ?? null,
            algae_bloom_share: num(row.bloom_frac) ?? null,
            satellite_date: row.date,
          },
        });
      }),
    );
    return compact(out);
  },
});
