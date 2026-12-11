import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-respiratory-growth",
  name: "Are flu, COVID and RSV growing? (US)",
  repo: "sethmund/baseline",
  category: "society",
  theme: "health",
  description:
    "The CDC's reproduction number (Rt) of the fastest-spreading of COVID-19, flu and RSV in a US state; above 1 means growth.",
  unit: "Rt",
  color: "#ff70a6",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/processed/rt.json"));
    if (!Array.isArray(d.estimates)) throw new Error("rt.json: no estimates");
    if (Date.now() - Date.parse(d.origin_date) > 21 * 86_400_000) throw new Error("Rt estimates are stale");
    const states = new Map<string, any[]>();
    for (const e of d.estimates) states.set(e.area, [...(states.get(e.area) ?? []), e]);
    return compact(
      [...states].map(([abbr, list]) => {
        const state = ctx.gaz.usState(abbr);
        if (!state) return undefined;
        const top = list.reduce((a, b) => (b.median > a.median ? b : a));
        return point(state.lon, state.lat, {
          title: state.name,
          value: top.median,
          label: `${top.disease} Rt ${top.median.toFixed(2)}, ${String(top.category).toLowerCase()}`,
          time: top.date,
          url: "https://www.cdc.gov/cfa-modeling-and-forecasting/rt-estimates/",
          extra: Object.fromEntries(
            list.map((e) => [e.disease, `Rt ${e.median.toFixed(2)} (${String(e.category).toLowerCase()})`]),
          ),
        });
      }),
    );
  },
});
