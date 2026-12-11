import { compact, defineSource, num, point } from "../lib/define.ts";

// European resorts are already on the map as "europe-ski-lifts".
const FEEDS = ["live", "live-china", "live-north-america"];

export default defineSource({
  id: "asia-ski-lifts",
  name: "Ski lifts running (Japan, China, North America)",
  repo: "howreyf/ski-lift-status",
  category: "nature",
  theme: "weather",
  description: "A ski resort in Japan, China or North America with lifts running at the latest daily check.",
  unit: "open lifts",
  color: "#caf0f8",
  license: "unspecified",
  async collect(ctx) {
    const base = (name: string) => ctx.raw(this.repo, "main", `docs/data/${name}.json`);
    const resorts = (await ctx.json(base("lifts")))?.resorts;
    if (!resorts) throw new Error("lifts.json: no resorts object");
    const since = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
    const feeds = await Promise.all(FEEDS.map((f) => ctx.json(base(f))));
    return compact(
      feeds.flatMap((feed) => {
        if (!(feed?.date >= since)) return [];
        return Object.entries<any>(feed.results ?? {}).map(([id, r]) => {
          const resort = resorts[id];
          const open = num(r.lifts_open);
          if (!resort || resort.group === "europe" || !r.ok || !open) return undefined;
          const total = Array.isArray(r.lifts) ? r.lifts.length : 0;
          return point(resort.location?.lon, resort.location?.lat, {
            title: resort.name,
            value: open,
            label: total ? `${open} of ${total} lifts open` : `${open} lifts open`,
            time: feed.updated,
            url: resort.website,
            extra: {
              region: resort.region ?? null,
              country: resort.country ?? null,
              runs_open: num(r.runs_open) ?? null,
            },
          });
        });
      }),
    );
  },
});
