import { compact, defineSource, num, point } from "../lib/define.ts";

const MAX_AGE_MS = 2 * 86_400_000;

export default defineSource({
  id: "thailand-air-quality",
  name: "Thailand air quality (PM2.5)",
  repo: "narit-casr/sky-atmosphere-monitor",
  category: "nature",
  theme: "environment",
  description: "Latest fine-particle (PM2.5) reading at a Thai Pollution Control Department station (Air4Thai).",
  unit: "µg/m³",
  color: "#c3f73a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "gh-pages", "dashboard_data/dashboard.json"));
    if (!Array.isArray(d?.stations)) throw new Error("dashboard.json: no stations");
    return compact(
      d.stations.map((s: any) => {
        const pm = num(s.PM25);
        const time = `${String(s.PM25_time).replace(" ", "T")}+07:00`;
        // Stations that stopped reporting keep their last value in the file.
        if (pm === undefined || pm < 0 || !(Date.now() - Date.parse(time) < MAX_AGE_MS)) return undefined;
        return point(s.lon, s.lat, {
          title: s.area ? `${s.name}, ${s.area}` : s.name,
          value: pm,
          label: `PM2.5 ${pm} µg/m³`,
          time,
          url: "https://air4thai.pcd.go.th",
          extra: {
            pm10_ugm3: num(s.PM10) ?? null,
            ozone_ppb: num(s.O3) ?? null,
            no2_ppb: num(s.NO2) ?? null,
            mobile_unit: s.type === "MOBILE",
          },
        });
      }),
    );
  },
});
