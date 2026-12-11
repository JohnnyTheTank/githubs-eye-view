import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "utah-road-weather",
  name: "Road weather stations in Utah",
  repo: "familygamejars-spec/upcanyon",
  category: "nature",
  theme: "weather",
  description: "A roadside weather station of the Utah transport department with air and road surface temperature.",
  unit: "°C",
  color: "#818cf8",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/udot/stations.json"));
    if (!Array.isArray(d.data)) throw new Error("stations.json: no data array");
    const celsius = (f: unknown) => {
      const v = num(f);
      return v === undefined ? undefined : Math.round(((v - 32) / 1.8) * 10) / 10;
    };
    return compact(
      (d.data as any[]).map((s) => {
        const air = celsius(s.airTempF);
        return point(s.lon, s.lat, {
          title: s.name,
          value: air,
          label: air !== undefined ? `${air} °C` : undefined,
          time: s.lastUpdated,
          key: String(s.id),
          extra: {
            road_surface_c: celsius(s.surfaceTempF) ?? null,
            road_surface: s.surfaceStatus ?? null,
            humidity_percent: num(s.humidity) ?? null,
            wind_kmh: num(s.windMph) !== undefined ? Math.round(s.windMph * 1.609) : null,
          },
        });
      }),
    );
  },
});
