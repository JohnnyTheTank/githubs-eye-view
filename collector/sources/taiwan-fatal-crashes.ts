import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 90;

export default defineSource({
  id: "taiwan-fatal-crashes",
  name: "Fatal road crashes in Taiwan",
  repo: "kiang/NPA_TMA",
  category: "transport",
  theme: "transit",
  description:
    "A road crash in which someone died within 24 hours, from the police agency's record of the last 90 published days.",
  unit: "deaths",
  color: "#ff3d6e",
  license: "CC BY compatible, source: National Police Agency, Ministry of the Interior, Taiwan; code MIT",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", `data/${year}/a1.csv`)), ",").filter((r) =>
      /^\d{8}$/.test(r.發生日期 ?? ""),
    );
    if (!rows.length) throw new Error("no crash rows");
    const iso = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
    const newest = rows
      .map((r) => r.發生日期)
      .sort()
      .at(-1)!;
    const since = new Date(Date.parse(iso(newest)) - DAYS * 86_400_000).toISOString().slice(0, 10);
    // One row per person involved: group them into crashes. Ages, genders and conditions are not taken over.
    const crashes = new Map<string, Record<string, string>[]>();
    for (const r of rows) {
      if (iso(r.發生日期) <= since) continue;
      const key = `${r.發生日期} ${r.發生時間} ${r.經度} ${r.緯度}`;
      const list = crashes.get(key) ?? [];
      list.push(r);
      crashes.set(key, list);
    }
    return compact(
      [...crashes.values()].map((people) => {
        const r = people[0];
        const m = r.死亡受傷人數?.match(/死亡(\d+);受傷(\d+)/);
        const dead = m ? Number(m[1]) : 1;
        const t = (r.發生時間 ?? "").padStart(6, "0");
        const vehicles = [...new Set(people.map((p) => p["當事者區分-類別-大類別名稱-車種"]).filter(Boolean))];
        return point(r.經度, r.緯度, {
          // The house number is cut off: it can be somebody's home.
          title: r.發生地點.split(" / ")[0].replace(/[\d之附-]+號.*$/, ""),
          value: dead,
          label: `${dead} killed`,
          time: `${iso(r.發生日期)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}+08:00`,
          extra: {
            injured: m ? Number(m[2]) : null,
            vehicles: vehicles.join(", "),
            crash_type: r["事故類型及型態大類別名稱"] || null,
            weather: r.天候名稱 || null,
          },
        });
      }),
    );
  },
});
