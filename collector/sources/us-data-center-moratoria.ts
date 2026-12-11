import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-data-center-moratoria",
  name: "US data-centre moratoria",
  repo: "WattlasIO/us-data-center-data",
  category: "infrastructure",
  theme: "internet",
  description:
    "A US county where planned data-centre campuses fall under a local building moratorium (one dot per county).",
  unit: "exposed campuses",
  color: "#ff4fd8",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/county_moratorium_summary.csv")));
    if (!rows.length || !("moratorium_exposed_pipeline_campuses" in rows[0])) throw new Error("unexpected county CSV");
    return compact(
      rows.map((r) => {
        const c = ctx.gaz.usCountyByName(r.county, r.state);
        const n = num(r.moratorium_exposed_pipeline_campuses);
        if (!c || !n) return undefined;
        return point(c.lon, c.lat, {
          title: `${r.county}, ${r.state}`,
          value: n,
          label: `${n} campus${n === 1 ? "" : "es"} under a moratorium`,
          url: `https://github.com/${this.repo}`,
          extra: {
            planned_campuses: num(r.confirmed_pipeline_campuses) ?? null,
            operating_campuses: num(r.operating_campuses) ?? null,
            planned_mw: num(r.grounded_pipeline_mw) ?? null,
          },
        });
      }),
    );
  },
});
