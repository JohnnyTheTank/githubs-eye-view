import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nepal-rain-gauges",
  name: "Rain gauges in Nepal",
  repo: "prasidupadhya/nepal-hazard-map",
  category: "nature",
  theme: "weather",
  description: "Rain measured over the past 24 hours by a station of Nepal's hydrology and meteorology department.",
  unit: "mm in 24 h",
  color: "#8e7dff",
  license:
    "Data belongs to the Department of Hydrology and Meteorology (DHM), Government of Nepal, via the BIPAD portal; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/latest.json"));
    if (!Array.isArray(d?.rain)) throw new Error("latest.json has no rain array");
    const cutoff = Date.parse(d.generated_at) - 2 * 86_400_000;
    return compact(
      d.rain.map((r: any) => {
        const mm = num(r.h24);
        if (mm === undefined || !(Date.parse(r.at) >= cutoff)) return undefined;
        return point(r.ll?.[0], r.ll?.[1], {
          title: r.name,
          value: mm,
          label: `${mm} mm / 24 h`,
          time: r.at,
          extra: { basin: r.basin ?? null, last_hour_mm: num(r.h1) ?? null },
        });
      }),
    );
  },
});
