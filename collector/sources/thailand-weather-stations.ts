import { compact, defineSource, num, point } from "../lib/define.ts";

const MAX_AGE_MS = 2 * 86_400_000;

export default defineSource({
  id: "thailand-weather-stations",
  name: "Thailand weather stations",
  repo: "narit-casr/sky-atmosphere-monitor",
  category: "nature",
  theme: "weather",
  description: "Latest air temperature at a Thai Meteorological Department weather station, with rain and wind.",
  unit: "°C",
  color: "#ff9f6e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "gh-pages", "dashboard_data/met_obs.json"));
    if (!Array.isArray(d?.stations)) throw new Error("met_obs.json: no stations");
    return compact(
      d.stations.map((s: any) => {
        const temp = num(s.TEMP);
        const time = `${String(s.TEMP_time).replace(" ", "T")}+07:00`;
        if (temp === undefined || !(Date.now() - Date.parse(time) < MAX_AGE_MS)) return undefined;
        return point(s.lon, s.lat, {
          title: s.area && s.area !== s.name ? `${s.name}, ${s.area}` : s.name,
          value: temp,
          label: `${temp} °C`,
          time,
          url: "https://www.tmd.go.th",
          extra: { humidity_pct: num(s.RH) ?? null, rain_mm: num(s.RAIN) ?? null, wind_ms: num(s.WIND) ?? null },
        });
      }),
    );
  },
});
