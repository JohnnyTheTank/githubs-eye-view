import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-grid-demand",
  name: "US electricity demand by grid region",
  repo: "MaxListon/beat-the-grid",
  category: "infrastructure",
  theme: "energy",
  description: "Latest hourly electricity demand of a US balancing authority (grid operator region), from EIA data.",
  unit: "MW",
  color: "#ffea00",
  license: "US public domain (credit requested), source: US Energy Information Administration, Form EIA-930; code MIT",
  async collect(ctx) {
    const board = await ctx.json<any[]>(ctx.raw(this.repo, "main", "docs/data/leaderboard.json"));
    if (!Array.isArray(board) || !board.length) throw new Error("leaderboard.json: no regions");
    const out = await Promise.all(
      board.map(async (r) => {
        const s = await ctx.json(ctx.raw(this.repo, "main", `docs/data/series/${r.ba}.json`));
        if (!Array.isArray(s?.actual)) throw new Error(`series/${r.ba}.json: no actual values`);
        let i = s.actual.length - 1;
        while (i >= 0 && typeof s.actual[i] !== "number") i--;
        const time = Date.parse(s.t0) + i * 3_600_000;
        // A region that stopped reporting is left out.
        // So is a zero, which EIA reports when an operator sends nothing.
        if (i < 0 || !(Date.now() - time < 3 * 86_400_000) || !(s.actual[i] > 0)) return undefined;
        const mw = s.actual[i] as number;
        // Peak of the last 24 hours.
        const day = (s.actual.slice(Math.max(0, i - 23), i + 1) as unknown[]).filter((v) => typeof v === "number");
        return point(r.lon, r.lat, {
          title: r.name,
          value: mw,
          label: `${mw.toLocaleString("en-US")} MW`,
          time: new Date(time).toISOString(),
          url: `https://github.com/${this.repo}`,
          extra: {
            code: r.ba,
            area: r.area ?? null,
            peak_24h_mw: Math.max(...(day as number[])),
            average_mw: Math.round(r.mean_mw),
          },
        });
      }),
    );
    const features = compact(out);
    if (!features.length) throw new Error("no region has demand from the last 3 days");
    return features;
  },
});
