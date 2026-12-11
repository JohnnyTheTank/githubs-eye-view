import { compact, defineSource, num, point } from "../lib/define.ts";

/** Start of the unit names as Taipower writes them → [name, lon, lat] (approximate plant sites). */
const PLANTS: [string, string, number, number][] = [
  ["大潭", "Datan gas plant", 121.05, 25.03],
  ["通霄", "Tongxiao gas plant", 120.66, 24.49],
  ["台中", "Taichung power plant", 120.48, 24.21],
  ["興達", "Hsinta power plant", 120.2, 22.86],
  ["南部", "Nanpu gas plant", 120.31, 22.6],
  ["大林", "Dalin power plant", 120.33, 22.54],
  ["林口", "Linkou coal plant", 121.3, 25.12],
  ["和平", "Hoping coal plant", 121.75, 24.3],
  ["協和", "Hsieh-ho oil plant", 121.74, 25.16],
  ["海湖", "Haihu gas plant", 121.29, 25.09],
  ["新桃", "Hsintao gas plant", 121.19, 24.76],
  ["國光", "Kuokuang gas plant", 121.31, 25.04],
  ["星彰", "Hsing Chang gas plant", 120.42, 24.12],
  ["星元", "Hsing Yuan gas plant", 120.43, 24.1],
  ["嘉惠", "Chiahui gas plant", 120.43, 23.55],
  ["豐德", "Fong Der gas plant", 120.37, 23.09],
  ["明潭", "Mingtan pumped storage", 120.86, 23.83],
  ["大觀", "Daguan hydro and pumped storage", 120.87, 23.87],
  ["德基", "Techi hydro plant", 121.17, 24.25],
  ["金門塔山", "Tashan plant, Kinmen", 118.3, 24.42],
  ["澎湖尖山", "Jianshan plant, Penghu", 119.66, 23.59],
];

export default defineSource({
  id: "taiwan-power-plants",
  name: "Taiwan power plant output",
  repo: "kiang/taipower_data",
  category: "infrastructure",
  theme: "energy",
  description: "Electricity a large Taiwanese power plant is generating right now (Taipower's live unit table).",
  unit: "MW",
  color: "#ff7043",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "master", "docs/genary.json"));
    if (!Array.isArray(d.aaData)) throw new Error("genary.json: no aaData");
    const time = new Date(`${String(d[""]).replace(" ", "T")}:00+08:00`);
    if (!(Date.now() - time.getTime() < 3 * 86_400_000)) throw new Error("genary.json is stale");
    const totals = PLANTS.map(() => ({ mw: 0, units: 0, running: 0 }));
    // Columns: fuel (HTML), group, unit name, installed MW, current MW, ...
    for (const [fuel, , unit, , output] of d.aaData as string[][]) {
      // Skip pumping load, solar and wind, and the small-hydro and subtotal rows.
      if (/儲能負載|Solar|Wind/.test(fuel) || /小計|小水力/.test(unit)) continue;
      const i = PLANTS.findIndex(([key]) => unit.startsWith(key));
      const mw = num(output);
      if (i < 0 || mw === undefined) continue;
      totals[i].mw += mw;
      totals[i].units++;
      if (mw > 0) totals[i].running++;
    }
    return compact(
      PLANTS.map(([, name, lon, lat], i) => {
        const t = totals[i];
        if (!t.units) return undefined;
        const mw = Math.round(t.mw);
        return point(lon, lat, {
          title: name,
          value: mw,
          label: `${mw} MW`,
          time: time.toISOString(),
          url: "https://www.taipower.com.tw/d006/loadGraph/loadGraph/genshx_e.html",
          extra: { units: t.units, units_generating: t.running },
        });
      }),
    );
  },
});
