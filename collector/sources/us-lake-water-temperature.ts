import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-lake-water-temperature",
  name: "US lake water temperature and ice",
  repo: "Wassim1313/lakescope-data",
  category: "nature",
  theme: "weather",
  description:
    "The latest satellite estimate of surface water temperature on a popular US lake, with its ice and algae status.",
  unit: "°F water",
  color: "#38e8ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "gh-pages", "index.json"));
    if (!Array.isArray(d.lakes)) throw new Error("index.json: no lakes");
    const cutoff = Date.now() - 14 * 86_400_000;
    return compact(
      (d.lakes as any[]).map((l) => {
        const temp = num(l.temp_f);
        if (temp === undefined || !(Date.parse(l.temp_date) >= cutoff)) return undefined;
        return point(l.lon, l.lat, {
          title: `${l.name}, ${l.state}`,
          value: temp,
          label: l.ice ? `${temp}°F, ice` : `${temp}°F`,
          time: `${l.temp_date}T00:00:00Z`,
          extra: {
            ice: l.ice ? (l.ice_band ?? "yes") : "none",
            temperature_trend: l.temp_trend ?? null,
            level_vs_normal_ft: num(l.level_vs_normal_ft) ?? null,
            level_trend: l.level_trend ?? null,
            algae: l.algae ?? null,
            data_by: "Atlas Labs (LakeScope)",
          },
        });
      }),
    );
  },
});
