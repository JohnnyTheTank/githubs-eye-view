import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "thailand-rainfall",
  name: "Rainfall in Thailand (ThaiWater)",
  repo: "nawakonnakhonchai-wq/Rain_24H",
  category: "nature",
  theme: "weather",
  description: "A rain station in Thailand with the rain of the past 24 hours, collected by ThaiWater.",
  unit: "mm in 24 h",
  color: "#818cf8",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "rainfall_24h.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("rainfall_24h.geojson: no features");
    const cutoff = Date.now() - 36 * 3_600_000;
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties;
        // "2026-12-11 08:00" in Thai time
        const time = `${String(p.datetime).replace(" ", "T")}:00+07:00`;
        const rain = num(p.rain_24h);
        if (rain === undefined || !(Date.parse(time) >= cutoff)) return undefined;
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: `${p.station_name}, ${p.province}`,
          value: rain,
          label: `${rain} mm`,
          time,
        });
      }),
    );
  },
});
