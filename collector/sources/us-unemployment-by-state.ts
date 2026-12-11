import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-unemployment-by-state",
  name: "US unemployment by state",
  repo: "PhorestPhoenix12/unemployment_chart",
  category: "society",
  theme: "economy",
  description: "Latest monthly unemployment rate of a US state, seasonally adjusted, from FRED.",
  unit: "% unemployed",
  color: "#ff9ecf",
  license: "GPL-3.0",
  async collect(ctx) {
    // The file writes a missing month as NaN, which is not valid JSON.
    const text = await ctx.text(ctx.raw(this.repo, "main", "unemployment_history.json"));
    const d = JSON.parse(text.replace(/\bNaN\b/g, "null"));
    const frames: { date: string; rates: Record<string, number> }[] = d.frames;
    const last = frames?.at(-1);
    if (!last?.rates) throw new Error("unemployment_history.json: no frames");
    // A month is published up to two months after it ends.
    if (!(Date.now() - Date.parse(last.date) < 120 * 86_400_000)) throw new Error(`stale: newest month ${last.date}`);
    const yearBefore = frames.find((f) => f.date === `${Number(last.date.slice(0, 4)) - 1}${last.date.slice(4)}`);
    return compact(
      Object.entries(last.rates).map(([abbr, raw]) => {
        const state = ctx.gaz.usState(abbr);
        const rate = num(raw);
        if (!state || rate === undefined) return undefined;
        const before = num(yearBefore?.rates[abbr]);
        return point(state.lon, state.lat, {
          title: `Unemployment in ${state.name}`,
          value: rate,
          label: `${rate}%`,
          time: `${last.date}T00:00:00Z`,
          url: `https://fred.stlouisfed.org/series/${abbr}UR`,
          extra: {
            month: last.date.slice(0, 7),
            change_in_a_year: before === undefined ? null : Math.round((rate - before) * 10) / 10,
          },
        });
      }),
    );
  },
});
