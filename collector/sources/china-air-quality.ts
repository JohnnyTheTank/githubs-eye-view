import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "china-air-quality",
  name: "Air quality stations in China",
  repo: "StorywithLove/envdata",
  category: "nature",
  theme: "environment",
  description: "Hourly air quality index measured at a monitoring station of China's national environment network.",
  unit: "AQI (China)",
  color: "#b8f500",
  license: "Apache-2.0",
  async collect(ctx) {
    // Folders and files are named in China Standard Time (UTC+8): Archive/CNEMC/2026-12-11/2026-12-11T08.csv
    let path: string | undefined;
    for (let back = 0; back < 4 && !path; back++) {
      const day = new Date(Date.now() + 8 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);
      try {
        path = (await ctx.listDir(this.repo, "main", `Archive/CNEMC/${day}`)).at(-1)?.path;
      } catch (e) {
        if (!String(e).includes("404")) throw e;
      }
    }
    if (!path) throw new Error("no CNEMC file in the past four days");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", path)));
    if (!rows.length || !("stationcode" in rows[0])) throw new Error("unexpected CSV header");
    return compact(
      rows.map((r) => {
        const aqi = num(r.aqi);
        if (aqi === undefined) return undefined;
        // "2026-12-11T0800"
        const t = /^(\d{4}-\d\d-\d\dT\d\d)(\d\d)$/.exec(r.timepoint);
        return point(r.longitude, r.latitude, {
          title: `${r.positionname}, ${r.area}`,
          value: aqi,
          label: `AQI ${aqi}`,
          time: t ? `${t[1]}:${t[2]}:00+08:00` : undefined,
          extra: {
            station: r.stationcode,
            main_pollutant: r.primarypollutant || null,
            pm2_5: num(r.pm2_5) ?? null,
            pm10: num(r.pm10) ?? null,
            o3: num(r.o3) ?? null,
            no2: num(r.no2) ?? null,
          },
        });
      }),
    );
  },
});
