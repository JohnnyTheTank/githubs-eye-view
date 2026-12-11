import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 7;

export default defineSource({
  id: "india-airport-delays",
  name: "Late departures at Indian airports",
  repo: "KashishSharma05/DelayLens",
  category: "transport",
  theme: "flights",
  description:
    "Share of tracked departures that left late over the last seven recorded days at a large Indian airport.",
  unit: "% late",
  color: "#ff7847",
  license: "unspecified",
  async collect(ctx) {
    const [daily, airports] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "app/data/airport_daily.csv")),
      ctx.text(ctx.raw(this.repo, "main", "app/data/airports.csv")),
    ]);
    const rows = parseCsv(daily, ",");
    return compact(
      parseCsv(airports, ",").map((a) => {
        const days = rows
          .filter((r) => r.airport === a.airport && (num(r.tracked_flights) ?? 0) > 0)
          .sort((x, y) => x.flight_date.localeCompare(y.flight_date))
          .slice(-DAYS);
        const sum = (k: string) => days.reduce((s, r) => s + (num(r[k]) ?? 0), 0);
        const tracked = sum("tracked_flights");
        if (!tracked) return undefined;
        const share = Math.round((1000 * sum("late_flights")) / tracked) / 10;
        return point(a.longitude, a.latitude, {
          title: `${a.airport_name} Airport, ${a.city}`,
          value: share,
          label: `${share}% late`,
          time: days.at(-1)?.flight_date,
          extra: {
            days: days.length,
            from: days[0].flight_date,
            flights: sum("flights"),
            tracked_flights: tracked,
            late_flights: sum("late_flights"),
            cancelled_flights: sum("cancelled_flights"),
          },
        });
      }),
    );
  },
});
