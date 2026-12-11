import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "britain-power-cuts",
  name: "Power cuts in England & Wales",
  repo: "rvaughan/grid_watch",
  category: "infrastructure",
  theme: "energy",
  description:
    "An unplanned power cut open right now on National Grid's distribution network (Midlands, South West England, South Wales).",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/powercuts.json"));
    if (!Array.isArray(d.incidents)) throw new Error("powercuts.json: no incidents");
    if (!(Date.now() - Date.parse(d.lastUpdated) < 3 * 86_400_000)) throw new Error("powercuts.json is stale");
    return compact(
      (d.incidents as { loc: [number, number]; id: string; region: string }[]).map((i) =>
        // `loc` is [latitude, longitude].
        point(i.loc?.[1], i.loc?.[0], {
          title: `Power cut · ${i.region}`,
          time: new Date(d.lastUpdated).toISOString(),
          url: "https://powercuts.nationalgrid.co.uk/",
          extra: { incident: i.id, region: i.region },
        }),
      ),
    );
  },
});
