import { compact, defineSource, point } from "../lib/define.ts";

/** First vertex in the middle of a geometry: a point that lies on the closed path itself. */
function anchor(g: any): [number, number] | undefined {
  let c = g?.coordinates;
  while (Array.isArray(c?.[0])) c = c[Math.floor(c.length / 2)];
  return Array.isArray(c) ? [c[0], c[1]] : undefined;
}

export default defineSource({
  id: "alpine-trail-closures",
  name: "Closed trails and outdoor areas",
  repo: "purple-lettuce/Bergbedingungen",
  category: "nature",
  theme: "environment",
  description: "A hiking trail, climbing spot or protected area that is closed right now (Digitize the Planet).",
  color: "#e0533d",
  license: "CC0-1.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/closures.json"));
    if (!Array.isArray(d?.results)) throw new Error("closures.json: no results array");
    const today = new Date().toISOString().slice(0, 10);
    return compact(
      d.results.map((r: any) => {
        if (r.start_on && r.start_on > today) return undefined;
        if (r.end_on && r.end_on < today) return undefined;
        const at = anchor(r.geometry);
        if (!at) return undefined;
        const activities = (r.activity_ids ?? []).map((id: number) => d.activities?.[id]).filter(Boolean);
        return point(at[0], at[1], {
          title: r.name_en || r.name || "Closure",
          label: "Closed",
          time: r.updated_at,
          extra: {
            since: r.start_on ?? null,
            until: r.end_on ? `${r.end_on}${r.end_on_preliminary ? " (preliminary)" : ""}` : null,
            affects: activities.slice(0, 4).join(", ") || null,
            published_by: r.responsible_organization?.name ?? null,
          },
        });
      }),
    );
  },
});
