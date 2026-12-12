import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Approximate station positions [lon, lat, name], as listed in the repository's ingest/collect.py. */
const STATIONS: Record<string, [number, number, string]> = {
  vijecnica: [18.434, 43.859, "Vijećnica"],
  bjelave: [18.423, 43.867, "Bjelave"],
  otoka: [18.362, 43.848, "Otoka"],
  saraj_polje: [18.341, 43.844, "Saraj Polje"],
  ilidza: [18.31, 43.83, "Ilidža"],
  vogosca: [18.344, 43.903, "Vogošća"],
  hadzici: [18.201, 43.822, "Hadžići"],
  ilijas: [18.271, 43.951, "Ilijaš"],
  ivan_sedlo: [18.035, 43.756, "Ivan Sedlo"],
};

export default defineSource({
  id: "sarajevo-air-quality",
  name: "Air quality around Sarajevo",
  repo: "bbasic1/ZagadjenjeSA",
  category: "nature",
  theme: "environment",
  description: "Latest hourly fine-particle level measured by a monitoring station in the Sarajevo valley.",
  unit: "µg/m³ PM2.5 or PM10",
  color: "#f4a261",
  license: "Measurements under the terms of their source: FHMZ BiH (Federal Hydrometeorological Institute); code MIT",
  async collect(ctx) {
    const now = new Date();
    const month = (back: number) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
    let rows: Record<string, string>[] = [];
    for (let back = 0; back < 2 && !rows.length; back++) {
      try {
        rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/fhmz/${month(back)}.csv`)));
      } catch (e) {
        if (!String(e).includes("404")) throw e;
      }
    }
    if (!rows.length || !("pollutant" in rows[0])) throw new Error("no FHMZ readings found");
    // Newest reading per station and pollutant. Times are "2026-12-11 00:00" UTC.
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const key = `${r.station}|${r.pollutant}`;
      if (num(r.value) !== undefined && (latest.get(key)?.time_utc ?? "") <= r.time_utc) latest.set(key, r);
    }
    const cutoff = Date.now() - 2 * 86_400_000;
    return compact(
      Object.entries(STATIONS).map(([id, [lon, lat, name]]) => {
        const fresh = (pollutant: string) => {
          const r = latest.get(`${id}|${pollutant}`);
          return r && Date.parse(`${r.time_utc.replace(" ", "T")}Z`) >= cutoff ? r : undefined;
        };
        const pm25 = fresh("PM2_5") ?? fresh("PM2.5");
        const main = pm25 ?? fresh("PM10");
        if (!main) return undefined;
        const v = num(main.value) as number;
        return point(lon, lat, {
          title: name,
          value: v,
          label: `${v} µg/m³ ${pm25 ? "PM2.5" : "PM10"}`,
          time: `${main.time_utc.replace(" ", "T")}:00Z`,
          extra: {
            pm10: num(fresh("PM10")?.value) ?? null,
            no2: num(fresh("NO2")?.value) ?? null,
            so2: num(fresh("SO2")?.value) ?? null,
            o3: num(fresh("O3")?.value) ?? null,
          },
        });
      }),
    );
  },
});
