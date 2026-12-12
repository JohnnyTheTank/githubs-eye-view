import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-tide-gauges",
  name: "Tide gauges in Japan",
  repo: "code4fukui/tidelevel",
  category: "nature",
  theme: "weather",
  description: "Latest sea level observed at a Japanese tide station, relative to the station's reference height.",
  unit: "cm",
  color: "#2fa8ff",
  license: "Source: Japan Meteorological Agency (気象庁); code MIT",
  async collect(ctx) {
    const stations = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "stations.csv")));
    if (!stations.length || !("code" in stations[0])) throw new Error("unexpected CSV header");
    // File names use the Japanese date (UTC+9).
    const jstDay = (back: number) =>
      new Date(Date.now() + 9 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);
    const latest = async (code: string) => {
      for (let back = 0; back < 3; back++) {
        const day = jstDay(back);
        const ymd = day.replaceAll("-", "");
        const url = ctx.raw(this.repo, "main", `data/${ymd.slice(0, 6)}/${code}/tide_obs_${ymd}_${code}.json`);
        try {
          const d = await ctx.json(url);
          // One value every `interval` seconds since midnight; missing readings are null.
          for (let i = (d.tide?.length ?? 0) - 1; i >= 0; i--) {
            if (typeof d.tide[i] !== "number") continue;
            const time = new Date(Date.parse(d.time) + i * d.interval * 1000).toISOString();
            return { cm: d.tide[i] as number, time };
          }
        } catch (e) {
          // Some files hold the upstream site's HTML error page instead of JSON.
          if (!String(e).includes("404") && !(e instanceof SyntaxError)) throw e;
        }
      }
      return undefined;
    };
    const out = [];
    for (let i = 0; i < stations.length; i += 12) {
      out.push(
        ...(await Promise.all(
          stations.slice(i, i + 12).map(async (s) => {
            const r = await latest(s.code);
            if (!r) return undefined;
            return point(s.lon, s.lat, {
              title: `${s.name} tide station`,
              value: r.cm,
              label: `${r.cm} cm`,
              time: r.time,
              extra: {
                operator: s.typeName || null,
                prefecture: s.pref || null,
                reference_height: s.reference || null,
                record_cm: num(s.max_level) ?? null,
              },
            });
          }),
        )),
      );
    }
    return compact(out);
  },
});
