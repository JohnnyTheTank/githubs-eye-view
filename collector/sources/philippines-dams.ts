import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Dam positions [lon, lat], rounded; from OpenStreetMap / Wikipedia knowledge of these well-known dams. */
const DAMS: Record<string, [number, number]> = {
  Ambuklao: [120.745, 16.459],
  Angat: [121.162, 14.914],
  Binga: [120.727, 16.396],
  Caliraya: [121.52, 14.296],
  Ipo: [121.148, 14.874],
  "La Mesa": [121.073, 14.714],
  "Magat Dam": [121.453, 16.824],
  Pantabangan: [121.109, 15.813],
  "San Roque": [120.683, 16.147],
};

export default defineSource({
  id: "philippines-dams",
  name: "Major dams in the Philippines",
  repo: "krystasis/ph-hazards",
  category: "infrastructure",
  theme: "weather",
  description:
    "Water level of a major Philippine dam compared with its normal high level, from PAGASA's daily reading.",
  unit: "m below normal high water level",
  color: "#72efdd",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", `data/dams/${year}.csv`)));
    if (!rows.length || !("rwl_m" in rows[0])) throw new Error("unexpected CSV header");
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if ((latest.get(r.dam)?.obs_date ?? "") <= r.obs_date) latest.set(r.dam, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const xy = DAMS[r.dam];
        const level = num(r.rwl_m);
        if (!xy || level === undefined) return undefined;
        const nhwl = num(r.nhwl_m);
        // Caliraya has no normal high water level (0 in the file).
        const below = nhwl ? Math.round((nhwl - level) * 100) / 100 : undefined;
        return point(xy[0], xy[1], {
          title: r.dam.endsWith("Dam") ? r.dam : `${r.dam} Dam`,
          value: below,
          label: `${level} m`,
          time: r.obs_date,
          extra: {
            water_level_m: level,
            normal_high_level_m: nhwl || null,
            change_24h_m: num(r.dev_24h_m) ?? null,
            open_gates: num(r.gates) ?? null,
            inflow_m3s: num(r.inflow_cms) ?? null,
            outflow_m3s: num(r.outflow_cms) ?? null,
          },
        });
      }),
    );
  },
});
