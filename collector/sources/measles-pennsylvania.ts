import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

export default defineSource({
  id: "measles-pennsylvania",
  name: "Measles cases, Pennsylvania",
  repo: "PittsburghPG/measles-tracker",
  category: "society",
  theme: "health",
  description:
    "Cumulative measles cases this year in a Pennsylvania county, as reported by the state health department.",
  unit: "cases this year",
  color: "#ffb4a2",
  license: "BSD-2-Clause",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/reported_cases_by_county.tsv")), "\t");
    if (!rows.length || !("county" in rows[0]) || !("cumulative_cases" in rows[0])) {
      throw new Error("reported_cases_by_county.tsv: unexpected columns");
    }
    const year = new Date().getUTCFullYear();
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (!r.date || Number(r.date.slice(0, 4)) < year - 1) continue;
      const prev = latest.get(r.county);
      if (!prev || r.date >= prev.date) latest.set(r.county, r);
    }
    const out: GeoFeature[] = [];
    for (const [name, r] of latest) {
      const county = ctx.gaz.usCountyByName(name, "PA");
      const cases = num(r.cumulative_cases);
      if (!county || !cases) continue;
      const f = point(county.lon, county.lat, {
        title: `${name} County, PA`,
        value: cases,
        label: `${cases} cases`,
        time: new Date(r.date).toISOString(),
        extra: { new_in_last_update: num(r.new_cases) ?? null, last_update: r.date },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
