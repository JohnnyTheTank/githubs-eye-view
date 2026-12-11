import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-data-center-pipeline",
  name: "US data centres being planned",
  repo: "WattlasIO/us-data-center-data",
  category: "infrastructure",
  theme: "internet",
  description: "Data-centre campuses announced or under construction in a US state (one dot per state).",
  unit: "pipeline campuses",
  color: "#a98bff",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/state_pipeline_summary.csv")));
    if (!rows.length || !("confirmed_pipeline_campuses" in rows[0])) throw new Error("unexpected state summary CSV");
    return compact(
      rows.map((r) => {
        const s = ctx.gaz.usState(r.state);
        const planned = num(r.confirmed_pipeline_campuses);
        if (!s || !planned) return undefined;
        const mw = num(r.grounded_pipeline_mw) ?? 0;
        return point(s.lon, s.lat, {
          title: `Data centres in ${s.name}`,
          value: planned,
          label: `${planned} planned${mw ? ` · ${Math.round(mw)} MW` : ""}`,
          url: `https://github.com/${this.repo}`,
          extra: {
            under_construction: num(r.under_construction_campuses) ?? null,
            operating: num(r.operating_campuses) ?? null,
            pipeline_mw: Math.round(mw),
            paused_by_moratorium: num(r.moratorium_exposed_pipeline_campuses) ?? null,
          },
        });
      }),
    );
  },
});
