import { gunzipSync } from "node:zlib";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const LATE = [
  "16_to_30_minutes_late",
  "31_to_60_minutes_late",
  "61_to_120_minutes_late",
  "121_to_180_minutes_late",
  "181_to_360_minutes_late",
  "more_than_360_minutes_late",
];

export default defineSource({
  id: "uk-airport-delays",
  name: "UK airport delays (latest month)",
  repo: "ivitskiy/uk-flight-delay-index-data",
  category: "transport",
  theme: "flights",
  description:
    "Share of departures from each UK airport that left more than 15 minutes late in the latest month of Civil Aviation Authority data.",
  unit: "% of departures late",
  color: "#ff7ad9",
  license: "unspecified",
  async collect(ctx) {
    const csv = gunzipSync(await ctx.bytes(ctx.raw(this.repo, "main", "data/airports.csv.gz"))).toString("utf8");
    const rows = parseCsv(csv, ",");
    if (!rows.length || !("period_start" in rows[0])) throw new Error("unexpected airports.csv");
    const monthly = rows.filter((r) => r.uk_end && r.direction === "D" && r.period_start === r.period_end);
    const month =
      monthly
        .map((r) => r.period_start)
        .sort()
        .at(-1) ?? "";
    // The authority publishes about two months behind.
    const age = Date.now() - Date.UTC(Number(month.slice(0, 4)), Number(month.slice(4)), 1);
    if (!(age < 120 * 86_400_000)) throw new Error(`latest month ${month} is too old`);
    const airports = new Map<string, { late: number; flights: number; cancelled: number; url: string }>();
    for (const r of monthly) {
      if (r.period_start !== month) continue;
      const a = airports.get(r.uk_end) ?? { late: 0, flights: 0, cancelled: 0, url: r.page_url };
      if (LATE.includes(r.metric)) {
        a.late += num(r.count_low) ?? 0;
        a.flights = num(r.denominator) ?? a.flights;
      }
      if (r.metric === "short_notice_cancellation") a.cancelled = num(r.count_low) ?? 0;
      airports.set(r.uk_end, a);
    }
    return compact(
      [...airports].map(([code, a]) => {
        const ap = ctx.gaz.airport(code);
        if (!ap || !a.flights) return undefined;
        const share = Math.round((a.late / a.flights) * 1000) / 10;
        return point(ap.lon, ap.lat, {
          title: ap.name,
          value: share,
          label: `${share}% late`,
          time: `${month.slice(0, 4)}-${month.slice(4)}-01`,
          url: a.url || undefined,
          extra: {
            month: `${month.slice(0, 4)}-${month.slice(4)}`,
            departures: a.flights,
            late_departures: a.late,
            short_notice_cancellations: a.cancelled,
          },
        });
      }),
    );
  },
});
