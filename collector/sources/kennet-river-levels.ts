import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** A gauge whose last reading is this much older than the newest one has fallen silent and is left out. */
const SILENT_MS = 2 * 86_400_000;

export default defineSource({
  id: "kennet-river-levels",
  name: "River levels in the Kennet catchment (England)",
  repo: "Rosprey/kennet-river-history",
  category: "nature",
  theme: "weather",
  description:
    "A river gauge in the Kennet and Pang catchments west of Reading with its latest water level and the change over that day.",
  unit: "m above stage datum",
  color: "#48cae4",
  license: "unspecified",
  async collect(ctx) {
    const [{ stations }, { measures }] = await Promise.all([
      ctx.json<{ stations: any[] }>(ctx.raw(this.repo, "main", "data/stations.json")),
      ctx.json<{ measures: Record<string, { last?: string }> }>(ctx.raw(this.repo, "main", "data/manifest.json")),
    ]);
    // The other kinds are flow, rainfall and groundwater. A measure without `last` has no readings.
    const gauges = stations.flatMap((s) =>
      (s.measures as any[]).flatMap((m) => {
        const last = m.kind === "level" ? measures[m.id]?.last : undefined;
        return last ? [{ s, id: m.id as string, last }] : [];
      }),
    );
    if (gauges.length === 0) throw new Error("no river level measures");
    const newest = Math.max(...gauges.map((g) => Date.parse(g.last)));
    const active = gauges.filter((g) => newest - Date.parse(g.last) <= SILENT_MS);
    return compact(
      await Promise.all(
        active.map(async ({ s, id, last }) => {
          // data/series/<measure>/YYYY-MM.csv holds every 15-minute reading of one month (UTC), oldest first.
          const path = `data/series/${id}/${last.slice(0, 7)}.csv`;
          const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", path))).filter(
            (r) => num(r.value) !== undefined,
          );
          const latest = rows.at(-1);
          if (!latest) return undefined;
          const first = rows.find((r) => r.dateTime.slice(0, 10) === latest.dateTime.slice(0, 10)) ?? latest;
          const v = Number(latest.value);
          return point(s.lon, s.lat, {
            title: [s.river, s.label].filter(Boolean).join(" at ") || s.key,
            value: v,
            label: `${v.toFixed(2)} m`,
            time: latest.dateTime,
            extra: {
              change_over_day_m: Math.round((v - Number(first.value)) * 1000) / 1000,
              catchment: s.sub || null,
              station: s.fm_ref ?? s.key,
            },
          });
        }),
      ),
    );
  },
});
