import { parseNdjson } from "../lib/csv.ts";
import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "sri-lanka-weather",
  name: "Weather stations in Sri Lanka",
  repo: "hhumal/metrological-dept-newsite-observations",
  category: "nature",
  theme: "weather",
  description: "The latest three-hourly report from a weather station of Sri Lanka's Department of Meteorology.",
  unit: "°C",
  color: "#ffb703",
  license: "unspecified",
  async collect(ctx) {
    // One file per day, sorted into YYYY/MM folders. Early in a month the newest file may be in last month's folder.
    const now = new Date();
    const months = [0, 1].map((back) => {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
      return `data/three-hourly/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    });
    const files: { path: string }[] = [];
    for (const dir of months) {
      try {
        files.unshift(...(await ctx.listDir(this.repo, "main", dir)));
      } catch (e) {
        if (!String(e).includes("404")) throw e;
      }
      if (files.length >= 2) break;
    }
    if (!files.length) throw new Error("no three-hourly files found");
    const latest = new Map<string, any>();
    for (const f of files.slice(-2)) {
      for (const r of parseNdjson(await ctx.text(ctx.raw(this.repo, "main", f.path)))) {
        const prev = latest.get(r.stationId);
        if (!prev || String(r.reportTime) >= String(prev.reportTime)) latest.set(r.stationId, r);
      }
    }
    return compact(
      [...latest.values()].map((r) =>
        point(r.lon, r.lat, {
          title: r.stationName,
          value: typeof r.temperature === "number" ? r.temperature : undefined,
          label: typeof r.temperature === "number" ? `${r.temperature} °C` : undefined,
          time: r.reportTime,
          extra: pick(r, ["district", "weatherType", "humidity", "totalRfSince830", "windSpeedKmh", "windDir", "mslp"]),
        }),
      ),
    );
  },
});
