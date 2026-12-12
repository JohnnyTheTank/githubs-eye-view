import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Summit coordinates [lon, lat] of the 11 Chilean volcanoes monitored in latest_consolidado.csv,
 * from the Smithsonian Global Volcanism Program (volcano.si.edu).
 */
const VOLCANOES: Record<string, [number, number]> = {
  Chaiten: [-72.646, -42.833],
  Copahue: [-71.183, -37.856],
  Isluga: [-68.833, -19.15],
  Lascar: [-67.73, -23.37],
  Lastarria: [-68.507, -25.168],
  Llaima: [-71.729, -38.692],
  "Nevados de Chillan": [-71.377, -36.863],
  PlanchonPeteroa: [-70.57, -35.24],
  "Puyehue-Cordon Caulle": [-72.117, -40.59],
  Tupungatito: [-69.804, -33.425],
  Villarrica: [-71.93, -39.42],
};

interface VrpRow {
  Fecha_Satelite_UTC?: string;
  Volcan?: string;
  Sensor?: string;
  VRP_MW?: string;
  "Clasificacion Mirova"?: string;
  Ultima_Actualizacion_UTC?: string;
}

export default defineSource({
  id: "chile-volcano-vrp",
  name: "Chilean volcano heat output (satellite)",
  repo: "MendozaVolcanic/VRP-chile",
  category: "nature",
  theme: "hazards",
  description:
    "A monitored Chilean volcano with its latest satellite-measured volcanic radiative power (MODIS/VIIRS, in megawatts).",
  color: "#ff5500",
  unit: "MW",
  license: "AGPL-3.0",
  cadence: "daily",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "latest_consolidado.csv"));
    const rows = parseCsv<VrpRow>(csv);
    // Keep the most recent observation (highest peak VRP if same day) per volcano.
    const latest = new Map<string, { row: VrpRow; vrp: number; time: string }>();
    for (const r of rows) {
      const name = r.Volcan?.trim();
      if (!name || !(name in VOLCANOES)) continue;
      const vrp = num(r.VRP_MW) ?? 0;
      const time =
        r.Ultima_Actualizacion_UTC || (r.Fecha_Satelite_UTC ? `${r.Fecha_Satelite_UTC.replace(" ", "T")}Z` : "");
      const prev = latest.get(name);
      if (!prev || time > prev.time || (time === prev.time && vrp > prev.vrp)) {
        latest.set(name, { row: r, vrp, time });
      }
    }
    return compact(
      [...latest.entries()].map(([name, { row, vrp, time }]) => {
        const [lon, lat] = VOLCANOES[name];
        const cls = row["Clasificacion Mirova"]?.trim();
        return point(lon, lat, {
          title: name === "PlanchonPeteroa" ? "Planchón-Peteroa" : name,
          value: vrp,
          label: `${vrp.toFixed(1)} MW${cls && cls !== "NULO" ? ` (${cls})` : ""}`,
          time: time || undefined,
          key: name,
          extra: {
            vrp_mw: vrp,
            sensor: row.Sensor ?? null,
            mirova_class: cls ?? null,
          },
        });
      }),
    );
  },
});
