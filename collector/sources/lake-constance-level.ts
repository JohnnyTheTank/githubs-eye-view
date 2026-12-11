import { defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "lake-constance-level",
  name: "Lake Constance water level",
  repo: "kaisiegfried-lab/bodensee-pegel-daten",
  category: "nature",
  theme: "weather",
  description: "Current water level of Lake Constance (Bodensee) at the Konstanz gauge.",
  unit: "cm",
  color: "#48cae4",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "live/konstanz.json"));
    if (typeof d.value_cm !== "number") throw new Error("konstanz.json has no value_cm");
    // Konstanz harbour gauge (Pegel Konstanz).
    const f = point(9.178, 47.659, {
      title: `Lake Constance at ${d.station ?? "Konstanz"}`,
      value: d.value_cm,
      label: `${d.value_cm} cm`,
      time: d.timestamp,
      extra: {
        level_m_nhn: d.value_m_nhn ?? null,
        trend_6h_cm: d.trend_6h_cm ?? null,
        trend_24h_cm: d.trend_24h_cm ?? null,
      },
    });
    return f ? [f] : [];
  },
});
