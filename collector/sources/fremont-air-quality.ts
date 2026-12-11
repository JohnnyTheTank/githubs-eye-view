import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "fremont-air-quality",
  name: "Air quality around Tesla's Fremont plant",
  repo: "shinrajp/tesla-fremont-air",
  category: "nature",
  theme: "environment",
  description:
    "An outdoor PurpleAir sensor near the Tesla factory in Fremont, California, with its EPA-corrected PM2.5 AQI of the past hour.",
  unit: "US AQI (PM2.5)",
  color: "#a3ff5c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data.json"));
    if (!Array.isArray(d?.sensors)) throw new Error("data.json has no sensors array");
    const time = typeof d.updated === "number" ? new Date(d.updated * 1000).toISOString() : undefined;
    return compact(
      d.sensors
        // Indoor sensors sit inside private buildings: leave them out.
        .filter((s: any) => !/indoor/i.test(String(s.name ?? "")))
        .map((s: any) => {
          const aqi = s.aqi_epa?.["60minute"] ?? s.aqi?.["60minute"];
          return point(s.lon, s.lat, {
            // "Comparison sensor C (3.0 km E, #22471)" → "Comparison sensor C (3.0 km E)"
            title: String(s.name ?? `Sensor ${s.id}`)
              .replace(/,?\s*#\d+/, "")
              .replace(/\s*\(\)/, ""),
            value: aqi,
            label: aqi != null ? `AQI ${aqi}` : undefined,
            time,
            url: `https://map.purpleair.com/?select=${s.id}`,
            extra: {
              pm25_ugm3_1h: s.pm?.["60minute"] ?? null,
              aqi_24h: s.aqi_epa?.["24hour"] ?? null,
              km_from_factory: s.km_facility ?? null,
              direction_from_factory: s.bearing_compass ?? null,
              wind: s.wind_position ?? null,
            },
          });
        }),
    );
  },
});
