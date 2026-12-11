import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-temperatures",
  name: "Japan temperatures (AMeDAS)",
  repo: "nature-wx-lab/weather-distribution-plus",
  category: "nature",
  theme: "weather",
  description:
    "Latest air temperature at a Japan Meteorological Agency automatic station (AMeDAS), with rain and wind.",
  unit: "°C",
  color: "#ffcf56",
  license: "unspecified",
  async collect(ctx) {
    const path = "data/temperature_distribution_tool/observed_realtime_station_observations.json";
    const d = await ctx.json(ctx.raw(this.repo, "main", path));
    if (!Array.isArray(d?.stations)) throw new Error("AMeDAS observations: no stations");
    if (!(Date.now() - Date.parse(d.latest_time) < 3 * 86_400_000)) throw new Error("AMeDAS observations are stale");
    return compact(
      d.stations.map((s: any) => {
        // Rain-only gauges have no temperature.
        const temp = num(s.temperature_c);
        if (temp === undefined) return undefined;
        return point(s.longitude, s.latitude, {
          title: s.name,
          value: temp,
          label: `${temp} °C`,
          time: s.observed_at,
          url: "https://www.jma.go.jp/bosai/amedas/",
          extra: {
            rain_last_hour_mm: num(s.precipitation_1h_mm) ?? null,
            wind_ms: num(s.wind_speed_ms) ?? null,
            altitude_m: num(s.elevation_m) ?? null,
          },
        });
      }),
    );
  },
});
