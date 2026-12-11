import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "lightning-strikes",
  name: "Lightning strikes",
  repo: "Meteoscience1/lightning-strikes-data",
  category: "nature",
  theme: "hazards",
  description: "The most recent lightning strikes detected worldwide, refreshed every few minutes.",
  color: "#fff35c",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "recent_strikes.json"));
    return compact(
      d.strikes.map((s: any) =>
        point(s.lon, s.lat, { title: "Lightning strike", time: new Date(s.time * 1000).toISOString() }),
      ),
    );
  },
});
