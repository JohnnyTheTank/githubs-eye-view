import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "singapore-air-temperature",
  name: "Singapore temperatures",
  repo: "ddanieltan/daily-weather-sg",
  category: "nature",
  theme: "weather",
  description: "Last air temperature of the latest archived day at a weather station in Singapore (data.gov.sg).",
  unit: "°C",
  color: "#fb8500",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "weather.json"));
    const stations = d?.metadata?.stations;
    const latest = d?.items?.at(-1);
    if (!Array.isArray(stations) || !Array.isArray(latest?.readings))
      throw new Error("weather.json: unexpected format");
    const values = new Map<string, unknown>(latest.readings.map((r: any) => [r.station_id, r.value]));
    return compact(
      stations.map((s: any) => {
        const temp = num(values.get(s.id));
        if (temp === undefined) return undefined;
        return point(s.location?.longitude, s.location?.latitude, {
          title: s.name,
          value: temp,
          label: `${temp} °C`,
          time: latest.timestamp,
        });
      }),
    );
  },
});
