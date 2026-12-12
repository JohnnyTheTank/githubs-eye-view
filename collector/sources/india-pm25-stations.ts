import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const CITIES = ["delhi", "mumbai", "jaipur"];

export default defineSource({
  id: "india-pm25-stations",
  name: "PM2.5 at stations in Delhi, Mumbai and Jaipur",
  repo: "Yashvardhan0505/aqi-forecast",
  category: "nature",
  theme: "environment",
  description:
    "An air-quality monitoring station in Delhi, Mumbai or Jaipur with its most recent daily mean PM2.5 concentration.",
  unit: "µg/m³ PM2.5 (daily mean)",
  color: "#c77dff",
  license: "Source: CPCB and state pollution control board monitors, via OpenAQ; code MIT",
  async collect(ctx) {
    const out = [];
    for (const city of CITIES) {
      const [stations, daily] = await Promise.all([
        ctx.text(ctx.raw(this.repo, "main", `data/${city}/stations.csv`)).then((t) => parseCsv(t)),
        // Full daily history since 2023 (about 1 MB per city).
        ctx.text(ctx.raw(this.repo, "main", `data/${city}/pm25_station_daily.csv`)).then((t) => parseCsv(t)),
      ]);
      const byId = new Map(stations.map((s) => [s.sensor_id, s]));
      const newest =
        daily
          .map((r) => r.date)
          .sort()
          .at(-1) ?? "";
      // Stations reporting in the last three days, latest value each.
      const cutoff = new Date(Date.parse(newest) - 2 * 86_400_000).toISOString().slice(0, 10);
      const latest = new Map<string, Record<string, string>>();
      for (const r of daily) {
        if (r.date < cutoff) continue;
        const prev = latest.get(r.sensor_id);
        if (!prev || r.date >= prev.date) latest.set(r.sensor_id, r);
      }
      for (const r of latest.values()) {
        const s = byId.get(r.sensor_id);
        if (!s) continue;
        const v = Number(r.value);
        out.push(
          point(s.longitude, s.latitude, {
            title: s.name,
            value: v,
            label: `${Math.round(v)} µg/m³`,
            time: r.date,
            extra: {
              city: city[0].toUpperCase() + city.slice(1),
              provider: s.provider || null,
              coverage: Number(r.coverage),
            },
          }),
        );
      }
    }
    return compact(out);
  },
});
