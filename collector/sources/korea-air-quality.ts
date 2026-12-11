import { compact, defineSource, num, point } from "../lib/define.ts";

type Station = {
  name: string;
  sido: string;
  lat: number;
  lon: number;
  pm25: number | null;
  pm10: number | null;
  dataTime?: string;
};

export default defineSource({
  id: "korea-air-quality",
  name: "Air quality (South Korea)",
  repo: "thsckdgns33/misemise",
  category: "nature",
  theme: "environment",
  description: "An AirKorea monitoring station with its latest fine-particle (PM2.5) reading.",
  unit: "µg/m³ PM2.5",
  color: "#a3e635",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ stations: Station[] }>(ctx.raw(this.repo, "main", "data/airkorea.json"));
    if (!Array.isArray(d.stations)) throw new Error("airkorea.json: no stations array");
    return compact(
      d.stations.map((s) => {
        const pm25 = num(s.pm25);
        if (pm25 === undefined) return undefined;
        return point(s.lon, s.lat, {
          title: `${s.name}, ${s.sido}`,
          value: pm25,
          label: `${pm25} µg/m³`,
          // "2026-12-11 12:00" in Korea time
          time: s.dataTime ? `${s.dataTime.replace(" ", "T")}:00+09:00` : undefined,
          key: `${s.sido} ${s.name}`,
          extra: { pm10: num(s.pm10) ?? null },
        });
      }),
    );
  },
});
