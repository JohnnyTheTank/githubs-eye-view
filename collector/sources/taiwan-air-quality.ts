import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "taiwan-air-quality",
  name: "Taiwan air quality",
  repo: "xuan-weather/xuan-weather",
  category: "nature",
  theme: "environment",
  description: "Latest air quality index at a government monitoring station in Taiwan (Ministry of Environment).",
  unit: "AQI",
  color: "#80ed99",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json(ctx.raw(this.repo, "main", "data/aqx-p-432.json"));
    if (!Array.isArray(rows)) throw new Error("aqx-p-432: not an array");
    return compact(
      rows.map((r: any) => {
        const aqi = num(r.aqi);
        if (aqi === undefined || aqi < 0) return undefined;
        const time = String(r.publishtime ?? "")
          .replaceAll("/", "-")
          .replace(" ", "T");
        return point(r.longitude, r.latitude, {
          title: `${r.sitename}, ${r.county}`,
          value: aqi,
          label: `AQI ${aqi}`,
          time: time ? `${time}+08:00` : undefined,
          extra: { pm25: num(r["pm2.5"]) ?? null, main_pollutant: r.pollutant || null },
        });
      }),
    );
  },
});
