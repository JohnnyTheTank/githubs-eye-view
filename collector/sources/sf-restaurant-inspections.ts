import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 90;

export default defineSource({
  id: "sf-restaurant-inspections",
  name: "San Francisco restaurant inspections",
  repo: "royho1/sf-restaurant-safety-map",
  category: "society",
  theme: "health",
  description: "The latest health inspection of each San Francisco food business inspected in the past 90 days.",
  unit: "violations found",
  color: "#fee440",
  license: "unspecified",
  async collect(ctx) {
    const [restaurants, inspections] = await Promise.all(
      ["restaurants", "inspections"].map((f) => ctx.text(ctx.raw(this.repo, "main", `data/processed/${f}.csv`))),
    );
    const all = parseCsv(inspections, ",");
    const newest =
      all
        .map((r) => r.inspection_date)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("inspections.csv: no rows");
    const since = new Date(Date.parse(newest) - DAYS * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, Record<string, string>>();
    for (const r of all) {
      if (r.inspection_date < since) continue;
      const old = latest.get(r.business_id);
      if (!old || old.inspection_date < r.inspection_date) latest.set(r.business_id, r);
    }
    return compact(
      parseCsv(restaurants, ",").map((b) => {
        const i = latest.get(b.business_id);
        if (!i) return undefined;
        return point(b.business_longitude, b.business_latitude, {
          title: b.business_name,
          value: num(i.violation_count) ?? 0,
          label: i.facility_rating_status,
          time: i.inspection_date,
          extra: {
            result: i.facility_rating_status,
            neighbourhood: b.analysis_neighborhood || null,
            inspection_type: i.inspection_type || null,
          },
        });
      }),
    );
  },
});
