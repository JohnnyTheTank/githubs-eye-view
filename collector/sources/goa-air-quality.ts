import { compact, defineSource, num, point } from "../lib/define.ts";

/** Goa with some margin; the feed also lists devices in central India. */
const GOA = { west: 73.6, south: 14.8, east: 74.4, north: 15.9 };

export default defineSource({
  id: "goa-air-quality",
  name: "Air quality sensors in Goa",
  repo: "publicmap/goa-aqi-logger",
  category: "nature",
  theme: "environment",
  description: "The latest PM2.5 reading of a public air-quality sensor in Goa, India.",
  unit: "µg/m³ PM2.5",
  color: "#86efac",
  license: "Source: AQI Online (aqionline.in); repo unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "output/geojson/aqi-latest.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("aqi-latest.geojson is not a FeatureCollection");
    const cutoff = Date.now() - 2 * 86_400_000;
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [];
        // Devices that went offline keep their last reading for months.
        if (!p.online || !p.isPublic || !(Date.parse(p.time) >= cutoff)) return undefined;
        if (!(lon >= GOA.west && lon <= GOA.east && lat >= GOA.south && lat <= GOA.north)) return undefined;
        const pm25 = num(p.pm25);
        if (pm25 === undefined) return undefined;
        return point(lon, lat, {
          title: "Air quality sensor in Goa",
          value: pm25,
          label: `${Math.round(pm25)} µg/m³`,
          time: p.time,
          key: p.device_id,
          extra: {
            pm10_ug_m3: num(p.pm10) ?? null,
            aqi_as_reported: num(p.aqi) ?? null,
            temperature_c: num(p.temp) === undefined ? null : Math.round(p.temp * 10) / 10,
            device: p.device_id ?? null,
          },
        });
      }),
    );
  },
});
