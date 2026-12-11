import { compact, defineSource, point } from "../lib/define.ts";

const WEEK_MS = 7 * 86_400_000;

export default defineSource({
  id: "netherlands-rail-disruptions",
  name: "Dutch rail disruptions",
  repo: "lassebenni/git-scraper-ns-storingen",
  category: "transport",
  theme: "transit",
  description: "A disruption or engineering work that affects Dutch trains now or within the next week.",
  color: "#ff8a1f",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "storingen.json"));
    if (!Array.isArray(list)) throw new Error("storingen.json: not an array");
    const now = Date.now();
    return compact(
      list.map((d: any) => {
        const start = Date.parse(d.start);
        const end = d.end ? Date.parse(d.end) : Number.POSITIVE_INFINITY;
        if (!(start <= now + WEEK_MS) || !(end >= now)) return undefined;
        const stations = d.publicationSections?.[0]?.section?.stations ?? [];
        // The middle station of the affected section stands for the whole stretch.
        const at = stations[Math.floor(stations.length / 2)]?.coordinate;
        if (!at) return undefined;
        const kind = d.type === "MAINTENANCE" ? "Engineering work" : "Disruption";
        return point(at.lng, at.lat, {
          title: `${kind}: ${String(d.title ?? "").replace(/\.$/, "")}`,
          label: start > now ? `Planned ${kind.toLowerCase()}` : kind,
          time: new Date(start).toISOString(),
          extra: {
            until: Number.isFinite(end) ? new Date(end).toISOString().slice(0, 16) : null,
            from_station: stations[0]?.name ?? null,
            to_station: stations[stations.length - 1]?.name ?? null,
          },
        });
      }),
    );
  },
});
