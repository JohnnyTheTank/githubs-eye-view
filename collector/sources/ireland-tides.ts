import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "ireland-tides",
  name: "Next high tides in Ireland",
  repo: "conor3618/taoide-data",
  category: "nature",
  theme: "weather",
  description: "The next predicted high and low water at a point on the Irish coast, from the Marine Institute.",
  color: "#4d96ff",
  license: "MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/tide_sites_latest.json"));
    if (!Array.isArray(d?.stations)) throw new Error("tide_sites_latest.json has no stations array");
    const now = new Date().toISOString().slice(0, 16);
    const next = (times: string[] | undefined) => times?.find((t) => t >= now);
    return compact(
      d.stations.map((s: any) => {
        const high = next(s.high_tides_utc);
        if (!high) return undefined;
        const low = next(s.low_tides_utc);
        return point(s.longitude, s.latitude, {
          title: String(s.stationID).replaceAll("_", " "),
          label: `High tide ${high.slice(11)} UTC`,
          time: `${high}:00Z`,
          extra: {
            next_high_tide_utc: high.replace("T", " "),
            next_low_tide_utc: low?.replace("T", " ") ?? null,
          },
        });
      }),
    );
  },
});
