import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "beef-cows-drought",
  name: "Beef cows in drought",
  repo: "AgEconTools/drought",
  category: "nature",
  theme: "environment",
  description:
    "Share of each US state's beef cow herd located in moderate (D1) or worse drought in the latest Drought Monitor week.",
  unit: "% of beef cows in D1+",
  color: "#c97b3a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/beef.json"));
    if (!Array.isArray(d.weeks) || !d.states) throw new Error("beef.json changed shape");
    const i = d.weeks.length - 1;
    const week = `${d.weeks[i]}T12:00:00Z`;
    return compact(
      Object.entries(d.states as Record<string, any>).map(([abbr, s]) => {
        const st = ctx.gaz.usState(abbr);
        const d1 = s.d1?.[i];
        if (!st || typeof d1 !== "number") return undefined;
        return point(st.lon, st.lat, {
          title: st.name,
          value: d1,
          label: `${d1}% of beef cows in drought`,
          time: week,
          extra: {
            beef_cows: s.cows ?? null,
            cows_in_drought: typeof s.cows === "number" ? Math.round((s.cows * d1) / 100) : null,
            pct_d2_plus: s.d2?.[i] ?? null,
            pct_d3_plus: s.d3?.[i] ?? null,
            pct_d4: s.d4?.[i] ?? null,
            census_year: d.census ?? null,
          },
        });
      }),
    );
  },
});
