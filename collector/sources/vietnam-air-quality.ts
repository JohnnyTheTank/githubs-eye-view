import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const MAX_AGE_MS = 3 * 86_400_000;

/** "11/12/2026 04:00" is day/month/year in Vietnam time (UTC+7). */
function parseTime(t: string): number {
  const m = /^(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d)$/.exec(t ?? "");
  return m ? Date.parse(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:00+07:00`) : Number.NaN;
}

export default defineSource({
  id: "vietnam-air-quality",
  name: "Air quality (Vietnam)",
  repo: "DeiET0702/vn-air-pollution-analysis",
  category: "nature",
  theme: "environment",
  description: "A government air monitoring station in Vietnam with its latest air quality index.",
  unit: "AQI",
  color: "#a7f3d0",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "air_quality_weather_data.csv"));
    // The file is a growing hourly history; the last rows cover well over three days of every station.
    const rows = parseCsv(tailCsv(text, 6000));
    if (!rows[0]?.Name || !rows[0]?.Timestamp) throw new Error("unexpected columns in air_quality_weather_data.csv");
    const latest = new Map<string, { row: Record<string, string>; ms: number }>();
    for (const row of rows) {
      const ms = parseTime(row.Timestamp);
      if (!(Date.now() - ms < MAX_AGE_MS) || num(row.AQI) === undefined) continue;
      const seen = latest.get(row.Name);
      if (!seen || ms > seen.ms) latest.set(row.Name, { row, ms });
    }
    return compact(
      [...latest.values()].map(({ row, ms }) => {
        const aqi = num(row.AQI);
        const pm25 = num(row["PM2.5"]);
        const pm10 = num(row.PM10);
        return point(row.Longitude, row.Latitude, {
          title: row.Name.replace(/\s*\(KK\)\s*$/, ""),
          value: aqi,
          label: `AQI ${aqi}`,
          time: new Date(ms).toISOString(),
          extra: {
            pm2_5: pm25 === undefined ? null : Math.round(pm25 * 10) / 10,
            pm10: pm10 === undefined ? null : Math.round(pm10 * 10) / 10,
            temperature_c: num(row.Temperature) ?? null,
            humidity_percent: num(row.Humidity) ?? null,
          },
        });
      }),
    );
  },
});
