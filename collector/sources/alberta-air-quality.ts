import { compact, defineSource, num, point } from "../lib/define.ts";

interface AlbertaSensor {
  sensor_index?: number;
  name?: string;
  latitude?: number;
  longitude?: number;
  humidity?: number;
  pm_corr?: number;
  last_seen?: string;
}

export default defineSource({
  id: "alberta-air-quality",
  name: "Air quality in Alberta (PM2.5)",
  repo: "DKevinM/AB_datapull",
  category: "nature",
  theme: "environment",
  description: "A fine-particle (PM2.5) air sensor in Alberta, Canada with its latest hourly corrected reading.",
  color: "#a7f3d0",
  unit: "µg/m³",
  license: "PurpleAir / Alberta Capital Airshed data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<AlbertaSensor[]>(ctx.raw(this.repo, "main", "data/ACA_PM25_map.json"));
    if (!Array.isArray(rows)) throw new Error("Expected array in ACA_PM25_map.json");
    return compact(
      rows.map((r) => {
        const pm = num(r.pm_corr);
        const rounded = pm !== undefined ? Math.round(pm * 10) / 10 : undefined;
        return point(r.longitude, r.latitude, {
          title: r.name || `Sensor ${r.sensor_index ?? ""}`.trim(),
          value: rounded,
          label: rounded !== undefined ? `${rounded} µg/m³ PM2.5` : undefined,
          time: r.last_seen,
          key: r.sensor_index !== undefined ? String(r.sensor_index) : r.name,
          extra: {
            pm25_ug_m3: rounded ?? null,
            humidity_pct: num(r.humidity) ?? null,
          },
        });
      }),
    );
  },
});
