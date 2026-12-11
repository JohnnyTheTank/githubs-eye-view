import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "california-beach-advisories",
  name: "Beach water warnings (California)",
  repo: "kylechoi101/surf-health",
  category: "nature",
  theme: "health",
  description: "A California beach where officials currently warn of or forbid water contact because of pollution.",
  color: "#fb7185",
  license: "AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/curated/closures.json"));
    if (!Array.isArray(d?.closures)) throw new Error("closures.json: no closures");
    return compact(
      d.closures.map((c: any) =>
        point(c.longitude, c.latitude, {
          title: c.name,
          label: [c.advisory_type, c.cause === "Unknown" ? null : c.cause].filter(Boolean).join(": "),
          time: c.started_at ? String(c.started_at).slice(0, 10) : undefined,
          url: c.advisory_website,
          extra: { county: c.county },
        }),
      ),
    );
  },
});
