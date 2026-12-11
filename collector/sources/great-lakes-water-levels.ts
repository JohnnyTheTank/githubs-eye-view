import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "great-lakes-water-levels",
  name: "Water levels on the Great Lakes",
  repo: "colinpjack/great-lakes-levels",
  category: "nature",
  theme: "weather",
  description:
    "A Canadian Hydrographic Service gauge on the Great Lakes and the St. Lawrence with its water level now.",
  unit: "m above chart datum",
  color: "#48cae4",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/snapshot.json"));
    if (!Array.isArray(d?.stations)) throw new Error("snapshot.json has no stations array");
    const cm = (v: unknown) => {
      const n = num(v);
      return n === undefined ? null : Math.round(n * 10) / 10;
    };
    return compact(
      d.stations.map((s: any) => {
        const level = num(s.cd);
        if (level === undefined) return undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: Math.round(level * 100) / 100,
          label: `${level.toFixed(2)} m above chart datum`,
          time: s.when,
          extra: {
            waterway: String(s.lake ?? "").replace(/_/g, " "),
            level_igld85_m: num(s.igld85) !== undefined ? Math.round(s.igld85 * 100) / 100 : null,
            change_24_hours_cm: cm(s.d24_cm),
            change_7_days_cm: cm(s.d7_cm),
          },
        });
      }),
    );
  },
});
