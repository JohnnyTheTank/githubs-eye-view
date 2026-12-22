import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "greenland-glacier-weather",
  name: "Weather at the Mittivakkat Glacier",
  repo: "abjoerk-sudo/sermilik_aws",
  category: "nature",
  theme: "weather",
  description: "A weather station at the Sermilik research station or on the Mittivakkat Glacier in East Greenland.",
  unit: "°C",
  color: "#818cf8",
  license: "Source: GEUS automatic weather stations (thredds.geus.dk); repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "weather.json"));
    if (!d?.stations) throw new Error("weather.json: no stations");
    const since = Date.now() - 3 * 86_400_000;
    return compact(
      Object.values<any>(d.stations).map((s) => {
        const m = s.latest_measurements ?? {};
        const t = num(m.temperature?.value);
        if (t === undefined || !(Date.parse(m.temperature.time) >= since)) return undefined;
        return point(s.longitude, s.latitude, {
          title: s.description || s.name,
          value: Math.round(t * 10) / 10,
          label: `${t.toFixed(1)} °C`,
          time: m.temperature.time,
          key: s.id,
          extra: {
            wind_m_s: num(m.wind_speed?.value) ?? null,
            humidity_pct: num(m.humidity?.value) ?? null,
            elevation_m: num(s.elevation_m) ?? null,
          },
        });
      }),
    );
  },
});
