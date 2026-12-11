import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "Matej2405/ZrakHR";

export default defineSource({
  id: "croatia-air-quality",
  name: "Air quality in Croatia",
  repo: REPO,
  category: "nature",
  theme: "environment",
  description: "A Croatian air quality station with the particle and nitrogen dioxide levels it last measured.",
  unit: "µg/m³ PM10",
  color: "#a7f3d0",
  license: "unspecified",
  async collect(ctx) {
    const [list, live] = await Promise.all([
      ctx.json<{ stations: any[] }>(ctx.raw(REPO, "main", "web/public/data/stations.json")),
      ctx.json<{ stations: any[] }>(ctx.raw(REPO, "data", "live/latest.json")),
    ]);
    const meta = new Map(list.stations.map((s) => [`${s.source}/${s.external_id}`, s]));
    const cutoff = new Date(Date.now() - 2 * 86_400_000).toISOString();
    return compact(
      live.stations.map((s) => {
        const station = meta.get(`${s.source}/${s.external_id}`);
        if (s.source !== "azo" || !station) return undefined;
        const read = (key: string) => {
          const v = s.values?.[key];
          return v && v.observed_at >= cutoff ? { value: num(v.value), time: v.observed_at as string } : undefined;
        };
        const pm10 = read("pm10");
        const pm25 = read("pm2_5");
        const no2 = read("nitrogen_dioxide");
        const parts = [
          pm10?.value === undefined ? undefined : `PM10 ${pm10.value}`,
          pm25?.value === undefined ? undefined : `PM2.5 ${pm25.value}`,
          no2?.value === undefined ? undefined : `NO₂ ${no2.value}`,
        ].filter(Boolean);
        if (!parts.length) return undefined;
        return point(station.lon, station.lat, {
          title: station.name,
          value: pm10?.value,
          label: `${parts.join(", ")} µg/m³`,
          time: pm10?.time ?? pm25?.time ?? no2?.time,
          extra: {
            network: station.network ?? null,
            pm10: pm10?.value ?? null,
            pm2_5: pm25?.value ?? null,
            no2: no2?.value ?? null,
          },
        });
      }),
    );
  },
});
