import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, pick, point } from "../lib/define.ts";

/** ABC road states, by the letter code at the start of `estado`; higher = worse. */
const SEVERITY: Record<string, { level: number; en: string }> = {
  b: { level: 1, en: "Passable with caution" },
  c: { level: 2, en: "Passable via detours" },
  g: { level: 2, en: "Vehicle restrictions" },
  h: { level: 2, en: "Special vehicle restrictions" },
  i: { level: 2, en: "Blocked by clean-up works" },
  d: { level: 3, en: "Impassable, road closed" },
  e: { level: 3, en: "Impassable due to social conflict (blockade)" },
};

export default defineSource({
  id: "bolivia-road-conditions",
  name: "Bolivia road blockades and closures",
  repo: "mauforonda/transitabilidad-bolivia",
  category: "transport",
  theme: "transit",
  description:
    "A road section in Bolivia that the national road agency (ABC) currently reports as blocked, closed, restricted or only passable with caution.",
  unit: "severity (1 caution … 3 impassable)",
  color: "#e94bff",
  license: "unspecified",
  async collect(ctx) {
    // ~16 MB of history since 2020, oldest first; current reports have no end date (fecha_fin) yet.
    const text = await ctx.text(ctx.raw(this.repo, "master", "data.csv"));
    const rows = parseCsv(tailCsv(text, 3000));
    if (!rows.length || !("estado" in rows[0])) throw new Error("data.csv: unexpected columns");
    return compact(
      rows
        .filter((r) => !r.fecha_fin?.trim())
        .map((r) => {
          const code = r.estado?.trim()[0] ?? "";
          const sev = SEVERITY[code];
          return point(r.longitud, r.latitud, {
            title: capitalise(r.sección || "road section"),
            value: sev?.level ?? 1,
            label: sev?.en ?? r.estado,
            time: r.fecha_reporte ? new Date(`${r.fecha_reporte.replace(" ", "T")}-04:00`).toISOString() : undefined,
            url: "https://transitabilidad.abc.gob.bo/",
            extra: pick(
              {
                status: r.estado,
                event: r.evento,
                weather: r.clima,
                restriction: r.restricción_vehicular,
                detour: r.alternativa_de_circulación_o_desvios,
                road: r.tipo_de_carretera,
                sector: r.sector,
              },
              ["status", "event", "weather", "restriction", "detour", "road", "sector"],
            ),
          });
        }),
    );
  },
});

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
