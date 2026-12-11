import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "kennet-river-levels",
  name: "River levels in the Kennet catchment (England)",
  repo: "Rosprey/kennet-river-history",
  category: "nature",
  theme: "weather",
  description:
    "A river gauge in the Kennet and Loddon catchments west of Reading with its latest water level and the change over that day.",
  unit: "m above stage datum",
  color: "#48cae4",
  license: "unspecified",
  async collect(ctx) {
    // data/daily/YYYY-MM-DD.csv holds every 15-minute reading of one day.
    const files = (await ctx.listDir(this.repo, "main", "data/daily")).filter((f) =>
      /^\d{4}-\d{2}-\d{2}\.csv$/.test(f.name),
    );
    const file = files.at(-1);
    if (!file) throw new Error("no daily reading files");
    const [rows, stations] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", file.path)).then((t) => parseCsv(t)),
      ctx.json<any[]>(ctx.raw(this.repo, "main", "data/stations.json")),
    ]);
    const byMeasure = new Map<string, any>();
    for (const s of stations)
      for (const m of [...(s.fm_measures ?? []), ...(s.hydro_measures ?? [])]) byMeasure.set(m, s);
    // First and last reading of the day per river-stage measure.
    const span = new Map<string, { first: Record<string, string>; last: Record<string, string> }>();
    for (const r of rows) {
      if (!/-level-stage-i-15_min-(mASD|m)$/.test(r.measure)) continue;
      const sp = span.get(r.measure);
      if (!sp) span.set(r.measure, { first: r, last: r });
      else {
        if (r.dateTime < sp.first.dateTime) sp.first = r;
        if (r.dateTime > sp.last.dateTime) sp.last = r;
      }
    }
    return compact(
      [...span].map(([measure, { first, last }]) => {
        const s = byMeasure.get(measure);
        if (!s) return undefined;
        const v = Number(last.value);
        const change = v - Number(first.value);
        return point(s.lon, s.lat, {
          title: [s.river, s.label].filter(Boolean).join(" at ") || s.label || s.ref,
          value: v,
          label: `${v.toFixed(2)} m`,
          time: last.dateTime,
          extra: {
            change_over_day_m: Number.isFinite(change) ? Math.round(change * 1000) / 1000 : null,
            catchment: s.catchment || null,
            station: s.ref,
          },
        });
      }),
    );
  },
});
