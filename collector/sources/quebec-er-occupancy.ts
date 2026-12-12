import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "quebec-er-occupancy",
  name: "Québec emergency room occupancy",
  repo: "Arephan/quebec-er-wait-times",
  category: "society",
  theme: "health",
  description: "How full the stretchers are in each emergency room in Québec, hour by hour.",
  unit: "% stretcher occupancy",
  color: "#4cc9f0",
  license:
    "MSSS open data (attribution required), source: Ministère de la Santé et des Services sociaux (MSSS), Console des urgences; code MIT",
  async collect(ctx) {
    const [fac, hourly] = await Promise.all(
      ["data/facilities.csv", "data/er-hourly.csv"].map((f) => ctx.text(ctx.raw(this.repo, "main", f))),
    );
    const rows = parseCsv(tailCsv(hourly, 2000), ",");
    const newest =
      rows
        .map((r) => r.ts_local)
        .sort()
        .at(-1) ?? "";
    if (!newest) throw new Error("er-hourly.csv: no rows");
    // Latest reading with a number per hospital, at most 12 hours behind the newest one.
    const floor = new Date(Date.parse(`${newest}Z`) - 12 * 3_600_000).toISOString().slice(0, 16);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.ts_local >= floor && num(r.stretcher_occupancy_pct) !== undefined) latest.set(r.facility_id, r);
    }
    return compact(
      parseCsv(fac, ",").map((f) => {
        const r = latest.get(f.id);
        const pct = num(r?.stretcher_occupancy_pct);
        if (!r || pct === undefined) return undefined;
        return point(f.lng, f.lat, {
          title: f.name,
          value: pct,
          label: `${pct}% full`,
          extra: {
            region: f.region_name,
            waiting_for_doctor: num(r.waiting) ?? null,
            people_present: num(r.present) ?? null,
            local_time: r.ts_local.replace("T", " "),
          },
        });
      }),
    );
  },
});
