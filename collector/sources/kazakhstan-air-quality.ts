import { gunzipSync } from "node:zlib";
import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const CITIES = ["almaty", "astana", "karaganda"];

export default defineSource({
  id: "kazakhstan-air-quality",
  name: "Air quality in Kazakhstan",
  repo: "qazybekb/AirDatakz-OpenData",
  category: "nature",
  theme: "environment",
  description: "Latest fine-particle (PM2.5) reading at a monitoring station in Almaty, Astana or Karaganda.",
  unit: "µg/m³ PM2.5",
  color: "#34d399",
  license: "CC-BY-NC-4.0",
  async collect(ctx) {
    const cutoff = Date.now() - 3 * 86_400_000;
    const out = [];
    for (const city of CITIES) {
      const gz = await ctx.bytes(ctx.raw(this.repo, "main", `${city}/pm25.csv.gz`));
      // The files hold the whole history in time order; the last rows cover the last few days.
      const rows = parseCsv(tailCsv(gunzipSync(gz).toString("utf8"), 20_000), ",");
      if (!rows.length || !("value_ugm3" in rows[0])) throw new Error("unexpected PM2.5 CSV");
      const latest = new Map<string, Record<string, string>>();
      for (const r of rows) latest.set(r.station_id, r);
      for (const r of latest.values()) {
        const v = num(r.value_ugm3);
        const time = new Date(r.datetime_utc.replace(" ", "T"));
        if (v === undefined || v <= 0 || v > 2000 || !(time.getTime() >= cutoff)) continue;
        out.push(
          point(r.lon, r.lat, {
            title: r.station_name.trim(),
            value: Math.round(v * 10) / 10,
            label: `${Math.round(v)} µg/m³`,
            time: time.toISOString(),
            extra: {
              city: city[0].toUpperCase() + city.slice(1),
              area: r.cluster_name || null,
              network: r.source || null,
            },
          }),
        );
      }
    }
    return compact(out);
  },
});
