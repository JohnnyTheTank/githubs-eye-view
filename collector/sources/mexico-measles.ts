import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

const DAY = 86_400_000;
const WINDOW_DAYS = 56;

/** "04/12/2026" or "2026-12-04" → ms; 9999-99-99 and blanks → undefined */
function day(s: string | undefined): number | undefined {
  const m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s ?? "");
  const t = Date.parse(m ? `${m[3]}-${m[2]}-${m[1]}` : (s ?? ""));
  return Number.isFinite(t) ? t : undefined;
}

export default defineSource({
  id: "mexico-measles",
  name: "Measles cases in Mexico",
  repo: "lapanquecita/sarampion",
  category: "society",
  theme: "health",
  description: "Confirmed measles cases this year among residents of a Mexican state.",
  unit: "cases this year",
  color: "#ff006e",
  license: "MIT",
  async collect(ctx) {
    // The file lists one anonymous record per case; only counts per state leave this function.
    const year = new Date().getUTCFullYear();
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/${year}.csv`)));
    if (!rows.length || !("ENTIDAD_RES" in rows[0]) || !("DIAGNOSTICO" in rows[0]) || !("FECHA_DIAGNOSTICO" in rows[0]))
      throw new Error(`data/${year}.csv: unexpected columns`);
    const published = day(rows[0].FECHA_ACTUALIZACION);
    if (published === undefined) throw new Error(`data/${year}.csv: no publication date`);
    const recent = new Map<string, number>();
    const total = new Map<string, number>();
    for (const r of rows) {
      // 1 = measles confirmed (3 = discarded).
      if (r.DIAGNOSTICO !== "1") continue;
      const code = r.ENTIDAD_RES.padStart(2, "0");
      total.set(code, (total.get(code) ?? 0) + 1);
      const when = day(r.FECHA_DIAGNOSTICO);
      if (when !== undefined && when > published - WINDOW_DAYS * DAY) recent.set(code, (recent.get(code) ?? 0) + 1);
    }
    const states = await ctx.json(ctx.raw(this.repo, "main", "assets/mexico.json"));
    if (!Array.isArray(states?.features) || states.features.length !== 32)
      throw new Error("mexico.json: not 32 states");
    return compact(
      states.features.map((f: any) => {
        const cases = total.get(f.properties.CVE_ENT);
        if (!cases) return undefined;
        const g = f.geometry;
        const rings: [number, number][][] =
          g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((p: any) => p[0]);
        // The largest ring is the mainland part of the state.
        const [lon, lat] = ringCentroid(rings.sort((a, b) => b.length - a.length)[0]);
        return point(lon, lat, {
          title: f.properties.NOM_ENT,
          value: cases,
          label: cases === 1 ? "1 case" : `${cases} cases`,
          time: new Date(published).toISOString(),
          extra: {
            diagnosed_in_last_8_weeks: recent.get(f.properties.CVE_ENT) ?? 0,
            data_as_of: new Date(published).toISOString().slice(0, 10),
          },
        });
      }),
    );
  },
});
