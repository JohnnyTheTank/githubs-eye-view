import { gunzipSync } from "node:zlib";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "metar-weather-stations",
  name: "Airport weather reports (METAR)",
  repo: "Valery35/planetx-live",
  category: "nature",
  theme: "weather",
  description:
    "An airport weather station with the temperature, wind and flight conditions of its latest METAR report (NOAA Aviation Weather Center).",
  unit: "°C",
  color: "#818cf8",
  license: "unspecified",
  async collect(ctx) {
    // The `data` branch is replaced by a single fresh commit on every run.
    const bytes = await ctx.bytes(ctx.raw(this.repo, "data", "weather/metars.cache.csv.gz"));
    const rows = parseCsv(gunzipSync(bytes).toString("utf8"), ",");
    if (rows.length === 0 || !("station_id" in rows[0])) throw new Error("unexpected METAR CSV header");
    return compact(
      rows.map((r) => {
        const temp = num(r.temp_c);
        const wind = num(r.wind_speed_kt);
        return point(r.longitude, r.latitude, {
          title: `Weather at ${r.station_id}`,
          value: temp,
          label: temp !== undefined ? `${temp} °C` : undefined,
          time: r.observation_time || undefined,
          key: r.station_id,
          extra: {
            report: r.raw_text || null,
            wind_kt: wind ?? null,
            wind_from_deg: num(r.wind_dir_degrees) ?? null,
            flight_category: r.flight_category || null,
            weather: r.wx_string || null,
          },
        });
      }),
    );
  },
});
