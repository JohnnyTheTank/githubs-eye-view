import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-surf-spots",
  name: "US surf spot waves",
  repo: "billywall732/snow-surf-report",
  category: "nature",
  theme: "weather",
  description: "Modelled wave height at a well-known US surf break, from the Open-Meteo marine forecast.",
  unit: "ft wave height",
  color: "#00f5d4",
  license: "Open-Meteo (free tier for non-commercial use), NOAA; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/report.json"));
    const items = d?.sections?.surf?.items;
    if (!Array.isArray(items)) throw new Error("report.json: no surf items");
    return compact(
      items.map((s: any) => {
        const w = s.waves?.data;
        const height = num(w?.heightFt);
        if (s.waves?.status !== "ok" || height === undefined) return undefined;
        return point(s.lon, s.lat, {
          title: `${s.name}, ${s.city}`,
          value: height,
          label: `${height} ft`,
          time: w.forTime,
          extra: {
            period_s: num(w.periodS) ?? null,
            direction_deg: num(w.directionDeg) ?? null,
            water_temp_f: num(w.seaSurfaceTempF) ?? null,
          },
        });
      }),
    );
  },
});
