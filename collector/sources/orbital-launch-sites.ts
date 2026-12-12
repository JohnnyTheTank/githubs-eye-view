import { compact, defineSource, point } from "../lib/define.ts";

/** Launch sites as the log names them → approximate pad position. */
const SITES: Record<string, [number, number]> = {
  Vandenberg: [-120.61, 34.73],
  "Cape Canaveral": [-80.577, 28.49],
  Kennedy: [-80.604, 28.608],
  Jiuquan: [100.29, 40.96],
  Taiyuan: [111.61, 38.85],
  Xichang: [102.03, 28.25],
  Wenchang: [110.951, 19.614],
  "Hainan Commercial": [110.93, 19.6],
  Mahia: [177.865, -39.262],
  Plesetsk: [40.58, 62.93],
  "Baikonur, Kazakhstan": [63.34, 45.96],
  Vostochny: [128.33, 51.88],
  "Kourou, French Guiana": [-52.77, 5.24],
  "Starbase, Texas": [-97.155, 25.997],
  "Satish Dhawan": [80.23, 13.72],
  Tanegashima: [130.97, 30.4],
  "Spaceport Kii": [135.89, 33.54],
  "Yellow Sea": [121.2, 36.4],
  "Yangjiang, South China Sea": [111.8, 21.6],
  Andoya: [15.59, 69.11],
  Naro: [127.54, 34.43],
  Wallops: [-75.466, 37.94],
  "Bowen, Australia": [148.11, -19.96],
  Palmachim: [34.69, 31.9],
  Semnan: [53.92, 35.23],
  Alcantara: [-44.4, -2.37],
  "Kwajalein, Marshall Islands": [167.74, 9.05],
};

export default defineSource({
  id: "orbital-launch-sites",
  name: "Orbital launches per launch site",
  repo: "jackson-the-pope/launch-index",
  category: "infrastructure",
  theme: "space",
  description: "How many rockets have tried to reach orbit from a launch site since January 2025.",
  unit: "launch attempts since 2025",
  color: "#ff5fa2",
  license: "CC BY 4.0, credit: Jackson Pope (LEO Launch Cost & Cadence Index) and Jonathan McDowell / GCAT; code MIT",
  async collect(ctx) {
    const launches = await ctx.json<Record<string, string>[]>(ctx.raw(this.repo, "main", "data/launches.json"));
    const sites = new Map<string, Record<string, string>[]>();
    for (const l of launches) {
      if (!SITES[l.launch_site]) continue;
      const list = sites.get(l.launch_site) ?? [];
      list.push(l);
      sites.set(l.launch_site, list);
    }
    return compact(
      [...sites].map(([name, list]) => {
        list.sort((a, b) => `${a.date_utc} ${a.time_utc}`.localeCompare(`${b.date_utc} ${b.time_utc}`));
        const last = list[list.length - 1];
        const [lon, lat] = SITES[name];
        return point(lon, lat, {
          title: name,
          value: list.length,
          label: `${list.length} launch${list.length === 1 ? "" : "es"}`,
          time: last.date_utc,
          extra: {
            successful: list.filter((l) => l.outcome === "Success").length,
            latest_rocket: last.vehicle,
            latest_mission: last.mission,
            latest_provider: last.provider,
          },
        });
      }),
    );
  },
});
