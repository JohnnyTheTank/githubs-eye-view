import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "spain-reservoirs",
  name: "Reservoirs in Spain",
  repo: "Newtral-datos/embalses_automatico",
  category: "infrastructure",
  theme: "weather",
  description: "How full a Spanish reservoir is according to the ministry's weekly hydrological bulletin.",
  unit: "% of capacity",
  color: "#2ec4ff",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "historicos/embalses.csv")));
    if (!rows.length || !("Porcentaje_Actual" in rows[0])) throw new Error("unexpected CSV header");
    const newest = rows
      .map((r) => r.Fecha)
      .sort()
      .at(-1);
    return compact(
      rows
        .filter((r) => r.Fecha === newest)
        .map((r) => {
          const pct = num(r.Porcentaje_Actual);
          if (pct === undefined) return undefined;
          return point(r.Longitude, r.Latitude, {
            title: r["Nombre completo"] || r.Embalses,
            value: pct,
            label: `${pct}% full`,
            time: r.Fecha,
            extra: {
              river: r.Ríos || null,
              basin: r.Cuenca || null,
              capacity_hm3: num(r.Capacidad) ?? null,
              stored_hm3: num(r.Actual) ?? null,
              change_week_hm3: num(r.Dif_semana_anterior) ?? null,
            },
          });
        }),
    );
  },
});
