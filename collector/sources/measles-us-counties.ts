import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 365;
const RECENT_DAYS = 30;

export default defineSource({
  id: "measles-us-counties",
  name: "Measles cases by US county (JHU)",
  repo: "CSSEGISandData/measles_data",
  category: "society",
  theme: "health",
  description:
    "Lab-confirmed measles cases reported in a US county over the past 12 months, from the Johns Hopkins measles tracker.",
  unit: "cases in 12 months",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "measles_county_all_updates.csv")));
    if (!rows.length || !("location_id" in rows[0]) || !("value" in rows[0])) {
      throw new Error("measles_county_all_updates.csv: unexpected columns");
    }
    const now = Date.now();
    const since = now - WINDOW_DAYS * 86_400_000;
    const recent = now - RECENT_DAYS * 86_400_000;
    // Each row is the number of new cases reported for a county on a date.
    const agg = new Map<string, { name: string; total: number; recent: number; last: string }>();
    for (const r of rows) {
      if (r.location_type !== "county") continue;
      const t = Date.parse(r.date);
      const v = num(r.value);
      if (!Number.isFinite(t) || t < since || v === undefined) continue;
      const a = agg.get(r.location_id) ?? { name: r.location_name, total: 0, recent: 0, last: "" };
      a.total += v;
      if (t >= recent) a.recent += v;
      if (r.date > a.last) a.last = r.date;
      agg.set(r.location_id, a);
    }
    const out: GeoFeature[] = [];
    for (const [fips, a] of agg) {
      const county = ctx.gaz.usCounty(fips);
      if (!county || a.total <= 0) continue;
      const f = point(county.lon, county.lat, {
        title: a.name,
        value: a.total,
        label: `${a.total} cases`,
        time: new Date(a.last).toISOString(),
        extra: { cases_last_30_days: a.recent, last_report: a.last, fips: fips.padStart(5, "0") },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
