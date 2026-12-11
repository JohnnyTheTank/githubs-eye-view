import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "socal-lane-closures",
  name: "Mountain road closures in Southern California",
  repo: "nielsenz/road-conditions-archive",
  category: "transport",
  theme: "transit",
  description:
    "A lane closure on a mountain road in Southern California, in effect or starting within two days (Caltrans).",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/current/lane_closures.json"));
    if (!Array.isArray(d.closures)) throw new Error("lane_closures.json: no closures");
    const now = Date.now();
    return compact(
      (d.closures as any[]).map((c) => {
        const starts = Date.parse(c.starts_at);
        const active = c.state === "in_effect" || (c.state === "scheduled" && starts < now + 2 * 86_400_000);
        if (!active || !(Date.parse(c.ends_at) >= now)) return undefined;
        return point(c.lon, c.lat, {
          title: [c.route, c.nearby].filter(Boolean).join(" near "),
          time: c.starts_at,
          key: c.id,
          extra: {
            kind: c.type ?? null,
            work: c.work ?? null,
            lanes_closed: c.lanes_closed ?? null,
            ends: c.ends_at,
          },
        });
      }),
    );
  },
});
