import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "colombia-reservoirs",
  name: "Hydropower reservoirs in Colombia",
  repo: "jsroncancio/embalses-sin",
  category: "infrastructure",
  theme: "weather",
  description: "Usable water left in a reservoir that feeds Colombia's national power grid.",
  unit: "% of usable volume",
  color: "#00e5c0",
  license: "CC BY 4.0, credit: jsroncancio/embalses-sin, original source XM S.A. E.S.P.; code MIT",
  async collect(ctx) {
    const [latestText, metaText] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/processed/xm_embalses_ultimo.csv")),
      ctx.text(ctx.raw(this.repo, "main", "data/processed/embalses.csv")),
    ]);
    const meta = new Map(parseCsv(metaText).map((r) => [r.embalse, r]));
    const rows = parseCsv(latestText);
    if (!rows.length || !("pct_util" in rows[0])) throw new Error("unexpected CSV header");
    return compact(
      rows.map((r) => {
        const m = meta.get(r.embalse);
        const pct = num(r.pct_util);
        if (!m || pct === undefined) return undefined;
        const v = Math.round(pct * 10) / 10;
        return point(m.longitud, m.latitud, {
          title: `${r.embalse} reservoir`,
          value: v,
          label: `${v}% full`,
          time: r.fecha,
          extra: {
            operator: m.operador || null,
            region: m.region_hidrologica || null,
            stored_energy_gwh: num(r.energia_gwh) ?? null,
            capacity_gwh: num(r.capacidad_gwh) ?? null,
            plants_downstream: m.plantas_aguas_abajo || null,
          },
        });
      }),
    );
  },
});
