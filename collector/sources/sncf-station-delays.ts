import { gunzipSync } from "node:zlib";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Stations with fewer confirmed trains that day are too noisy for a percentage. */
const MIN_TRAINS = 5;

export default defineSource({
  id: "sncf-station-delays",
  name: "Train delays by French station (SNCF)",
  repo: "Deseart27/sncf-delay-map",
  category: "transport",
  theme: "transit",
  description:
    "A French railway station with the share of its trains that arrived late on the latest day in the SNCF real-time feed (published two days later).",
  unit: "% of trains late",
  color: "#ff2d95",
  license: "ODbL-1.0",
  async collect(ctx) {
    const days = (await ctx.listDir(this.repo, "main", "data/days")).filter((f) =>
      /^\d{4}-\d{2}-\d{2}\.csv\.gz$/.test(f.name),
    );
    const latest = days.at(-1);
    if (!latest) throw new Error("data/days: no day files");
    const date = latest.name.slice(0, 10);
    const [stationsText, dayBytes] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "data/stations.csv")),
      ctx.bytes(ctx.raw(this.repo, "main", latest.path)),
    ]);
    const stations = new Map(parseCsv(stationsText, ",").map((s) => [s.stop_id, s]));
    const rows = parseCsv(gunzipSync(dayBytes).toString("utf8"), ",");
    if (rows.length === 0 || !("late" in rows[0])) throw new Error("unexpected day CSV header");
    return compact(
      rows.map((r) => {
        const s = stations.get(r.stop_id);
        const confirmed = num(r.confirmed) ?? 0;
        const late = num(r.late) ?? 0;
        if (!s || confirmed < MIN_TRAINS) return undefined;
        const pct = Math.round((late / confirmed) * 100);
        return point(s.lon, s.lat, {
          title: s.name,
          value: pct,
          label: `${pct}% late`,
          time: `${date}T12:00:00Z`,
          key: r.stop_id,
          extra: {
            trains: confirmed,
            late,
            late_15_min: num(r.late15) ?? null,
            cancelled: num(r.cancelled) ?? null,
            avg_delay_min: Math.round((num(r.delay_s) ?? 0) / confirmed / 6) / 10,
            mode: s.mode,
          },
        });
      }),
    );
  },
});
