import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "spain-weather-stations",
  name: "Weather stations in Spain (AEMET)",
  repo: "JuanJimenez798/tfm-incendios-aemet",
  category: "nature",
  theme: "weather",
  description:
    "A station of Spain's weather service AEMET with the highest and lowest temperature, wind and rain of its last full day. Source: AEMET.",
  unit: "°C (day's high)",
  color: "#818cf8",
  license: "unspecified",
  async collect(ctx) {
    const [stationsText, dailyText] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", "datos/obs_estaciones.csv")),
      ctx.text(ctx.raw(this.repo, "main", "datos/obs_diaria.csv")),
    ]);
    if (!dailyText.startsWith("indicativo,fecha,")) throw new Error("unexpected obs_diaria.csv header");
    const stations = new Map(parseCsv(stationsText, ",").map((s) => [s.indicativo, s]));
    // The file holds months of days; the newest are at the end of each run's rows, so a long tail is enough.
    const rows = parseCsv(tailCsv(dailyText, 20_000), ",");
    const cutoff = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
    // Today is still running, so its high is not the day's high yet.
    const today = new Date().toISOString().slice(0, 10);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.fecha.slice(0, 10) < cutoff || r.fecha.slice(0, 10) >= today || num(r.tmax) === undefined) continue;
      const seen = latest.get(r.indicativo);
      if (!seen || r.fecha > seen.fecha) latest.set(r.indicativo, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const s = stations.get(r.indicativo);
        const max = num(r.tmax);
        if (!s) return undefined;
        return point(s.lon, s.lat, {
          title: s.ubi,
          value: max,
          label: `${max} °C`,
          time: `${r.fecha.slice(0, 10)}T12:00:00Z`,
          key: r.indicativo,
          extra: {
            low_c: num(r.tmin) ?? null,
            rain_mm: num(r.prec) ?? null,
            max_gust_ms: num(r.racha) ?? null,
          },
        });
      }),
    );
  },
});
