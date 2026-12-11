import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "taiwan-weather-stations",
  name: "Taiwan temperatures",
  repo: "xuan-weather/xuan-weather",
  category: "nature",
  theme: "weather",
  description: "Latest air temperature at an automatic weather station in Taiwan (Central Weather Administration).",
  unit: "°C",
  color: "#ffb703",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/cwa-O-A0001-001.json"));
    const stations = d?.cwaopendata?.dataset?.Station;
    if (!Array.isArray(stations)) throw new Error("O-A0001-001: no stations");
    // The agency marks missing readings with codes around -99.
    const reading = (v: unknown) => {
      const n = num(v);
      return n !== undefined && n > -90 ? n : undefined;
    };
    return compact(
      stations.map((s: any) => {
        const temp = reading(s.WeatherElement?.AirTemperature);
        const at = s.GeoInfo?.Coordinates?.find((c: any) => c.CoordinateName === "WGS84");
        if (temp === undefined || temp > 50 || !at) return undefined;
        return point(at.StationLongitude, at.StationLatitude, {
          title: `${s.StationName}, ${s.GeoInfo.CountyName}`,
          value: temp,
          label: `${temp} °C`,
          time: s.ObsTime?.DateTime,
          extra: {
            humidity_pct: reading(s.WeatherElement.RelativeHumidity) ?? null,
            wind_ms: reading(s.WeatherElement.WindSpeed) ?? null,
            altitude_m: reading(s.GeoInfo.StationAltitude) ?? null,
          },
        });
      }),
    );
  },
});
