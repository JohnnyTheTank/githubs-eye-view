import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-dams",
  name: "Dam storage in Japan",
  repo: "WeatherNote/japan-dam-map",
  category: "infrastructure",
  theme: "weather",
  description: "How full a Japanese dam reservoir is, as last reported on the river ministry's public gauge pages.",
  unit: "% storage rate",
  color: "#38e8c8",
  license: "unspecified",
  async collect(ctx) {
    const [list, live] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/dams.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/realtime.json")),
    ]);
    if (!Array.isArray(list?.dams) || !live?._timestamp) throw new Error("unexpected file format");
    const fetched = Date.parse(`${live._timestamp.slice(0, 19)}Z`);
    return compact(
      list.dams.map((d: any) => {
        const r = live[d.id];
        const rate = num(r?.rate);
        // Many dams without a storage rate are reported as exactly 0, so those are skipped.
        if (!rate || rate < 0 || !r.updatedAt) return undefined;
        // "2026/12/10 19:50" is Japan time.
        const time = new Date(`${String(r.updatedAt).replaceAll("/", "-").replace(" ", "T")}+09:00`);
        if (!(Math.abs(fetched - time.getTime()) < 7 * 86_400_000)) return undefined;
        return point(d.lng, d.lat, {
          title: d.nameEn ? `${d.name} (${d.nameEn})` : d.name,
          value: rate,
          label: `${rate}%`,
          time: time.toISOString(),
          extra: {
            water_level_m: num(r.level) ?? null,
            inflow_m3s: num(r.inflow) ?? null,
            outflow_m3s: num(r.outflow) ?? null,
            capacity_m3: num(d.totalCapacity) ?? null,
            operator: d.operator ?? null,
          },
        });
      }),
    );
  },
});
