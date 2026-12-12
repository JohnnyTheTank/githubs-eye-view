import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

/** VigiEau restriction levels, weakest first. */
const LEVELS: Record<string, [number, string]> = {
  vigilance: [1, "watch"],
  alerte: [2, "alert"],
  alerte_renforcee: [3, "heightened alert"],
  crise: [4, "crisis"],
};

export default defineSource({
  id: "france-drought-restrictions",
  name: "Drought water restrictions (France)",
  repo: "Asensio94/acuiferos-francia",
  category: "nature",
  theme: "weather",
  description: "A French département where water use is restricted today because of drought, sized by the level.",
  unit: "1 watch, 2 alert, 3 heightened alert, 4 crisis",
  color: "#f4a261",
  license:
    "Licence Ouverte 2.0, source: VigiEau, French Ministry of Ecological Transition; outlines IGN Admin Express; code MIT",
  async collect(ctx) {
    const [csv, geo] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/vigieau.csv")),
      ctx.json(ctx.raw(this.repo, "main", "data/departements.geojson")),
    ]);
    // Largest outer ring of each département, so islands do not pull the marker out to sea.
    const centres = new Map<string, [number, number]>();
    for (const f of geo?.features ?? []) {
      const g = f.geometry;
      const rings: [number, number][][] =
        g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((p: any) => p[0]);
      rings.sort((a, b) => b.length - a.length);
      centres.set(String(f.properties.code), ringCentroid(rings[0]!));
    }
    // One row per département and day, appended daily.
    const rows = parseCsv(tailCsv(csv, 500), ",");
    if (!rows.length || !("max" in rows[0]) || !centres.size) throw new Error("unexpected file format");
    const latest = rows
      .map((r) => r.date)
      .sort()
      .at(-1);
    return compact(
      rows
        .filter((r) => r.date === latest)
        .map((r) => {
          const level = LEVELS[r.max];
          const c = centres.get(r.department);
          if (!level || !c) return undefined;
          return point(Math.round(c[0] * 1000) / 1000, Math.round(c[1] * 1000) / 1000, {
            title: `${r.department_name} (${r.department})`,
            value: level[0],
            label: level[1],
            time: r.date,
            url: "https://vigieau.gouv.fr/",
            extra: {
              groundwater: LEVELS[r.groundwater]?.[1] ?? null,
              surface_water: LEVELS[r.surface]?.[1] ?? null,
              drinking_water: LEVELS[r.drinking]?.[1] ?? null,
            },
          });
        }),
    );
  },
});
