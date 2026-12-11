import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "Matej2405/ZrakHR";

export default defineSource({
  id: "croatia-weather-stations",
  name: "Weather in Croatia",
  repo: REPO,
  category: "nature",
  theme: "weather",
  description: "A weather station of Croatia's meteorological service with the air temperature it last reported.",
  unit: "°C",
  color: "#818cf8",
  license: "unspecified",
  async collect(ctx) {
    // One XML file per hour in a folder per month; early in a month the newest file may be in the month before.
    let files: { path: string }[] = [];
    for (const back of [0, 1]) {
      const month = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 7);
      files = await ctx.listDir(REPO, "data", `raw/dhmz/${month}`).catch(() => []);
      if (files.length) break;
    }
    const newest = files.at(-1);
    const stamp = /dhmz_(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.xml$/.exec(newest?.path ?? "");
    if (!newest || !stamp) throw new Error("no hourly DHMZ file found");
    const time = `${stamp[1]}-${stamp[2]}-${stamp[3]}T${stamp[4]}:${stamp[5]}:${stamp[6]}Z`;
    if (Date.now() - Date.parse(time) > 3 * 86_400_000) throw new Error(`newest DHMZ file is from ${time}`);
    const xml = await ctx.text(ctx.raw(REPO, "data", newest.path));
    return compact(
      [...xml.matchAll(/<Grad [^>]*>([\s\S]*?)<\/Grad>/g)].map(([, block]) => {
        const tag = (name: string) => {
          const v = new RegExp(`<${name}>([^<]*)</${name}>`).exec(block)?.[1]?.trim();
          return v && v !== "-" ? v : undefined;
        };
        const temp = num(tag("Temp"));
        if (temp === undefined) return undefined;
        const humidity = num(tag("Vlaga"));
        return point(num(tag("Lon")), num(tag("Lat")), {
          title: tag("GradIme") ?? "Weather station",
          value: temp,
          label: `${temp} °C`,
          time,
          extra: {
            // Some stations send 0 when they have no humidity sensor.
            humidity_percent: humidity || null,
            pressure_hpa: num(tag("Tlak")) ?? null,
            wind_m_per_s: num(tag("VjetarBrzina")) ?? null,
            weather: tag("Vrijeme") ?? null,
          },
        });
      }),
    );
  },
});
