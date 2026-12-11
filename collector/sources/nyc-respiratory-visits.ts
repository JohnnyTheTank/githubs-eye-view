import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "nyc-respiratory-visits",
  name: "Respiratory illness in NYC emergency rooms",
  repo: "nychealth/respiratory-illness-data",
  category: "society",
  theme: "health",
  description:
    "The share of emergency department visits from a New York neighbourhood that were for respiratory illness in the latest week (NYC Health Department).",
  unit: "% of emergency visits",
  color: "#ff7ac8",
  license: "unspecified",
  async collect(ctx) {
    const rows = async (file: string) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/${file}.csv`)));
    const visits = await rows("ED_data_by_neighborhood");
    const cases = await rows("Case_data_by_neighborhood");
    // Neighbourhood outlines (United Hospital Fund areas) from the same department's data portal.
    const shapes = await ctx.json(ctx.raw("nychealth/EH-dataportal", "production", "static/geojson/UHF42.geojson"));

    const areas = new Map<string, { name: string; borough: string; centre: [number, number] }>();
    for (const f of shapes.features) {
      const polys: [number, number][][][] =
        f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
      // The largest part, so that islets do not pull the point into the water.
      const main = polys.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
      areas.set(String(f.properties.GEOCODE), {
        name: f.properties.GEONAME,
        borough: f.properties.BOROUGH,
        centre: ringCentroid(main),
      });
    }

    const latest = visits
      .map((r) => r.date)
      .sort()
      .at(-1);
    if (!latest) throw new Error("ED_data_by_neighborhood.csv: no dates");
    const caseRows = new Map(cases.filter((r) => r.date === latest).map((r) => [r.neighborhood, r]));

    return compact(
      visits
        .filter((r) => r.date === latest)
        .map((r) => {
          const share = num(r["Respiratory illness visits"]);
          // Small areas are published together, e.g. "105/106/107".
          const parts = compact(r.neighborhood.split("/").map((code) => areas.get(code)));
          if (share === undefined || !parts.length) return undefined;
          const lon = parts.reduce((s, p) => s + p.centre[0], 0) / parts.length;
          const lat = parts.reduce((s, p) => s + p.centre[1], 0) / parts.length;
          const c = caseRows.get(r.neighborhood);
          return point(lon, lat, {
            title: `${parts.map((p) => p.name).join(" / ")}, ${parts[0].borough}`,
            value: share,
            label: `${share}% of emergency visits`,
            time: `${latest}T00:00:00Z`,
            url: "https://www.nyc.gov/assets/doh/respiratory-illness-data/index.html",
            extra: {
              flu_cases_per_100k: num(c?.["Flu case rate"]) ?? null,
              covid_cases_per_100k: num(c?.["COVID-19 case rate"]) ?? null,
              rsv_cases_per_100k: num(c?.["RSV case rate"]) ?? null,
            },
          });
        }),
    );
  },
});
