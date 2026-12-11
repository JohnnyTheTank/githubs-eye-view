import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "dark-vessel-detections",
  name: "Ships seen by radar without AIS",
  repo: "xavierndavis-creator/shadow-fleet-tracker",
  category: "transport",
  theme: "ships",
  description:
    "A spot off Iranian oil terminals and transfer areas where satellite radar saw a ship at least twice in about five weeks that matched no AIS broadcast; a lead, not an identification.",
  unit: "detections",
  color: "#b388ff",
  license: "MIT (repository); radar detections from Global Fishing Watch (non-commercial use, attribution)",
  async collect(ctx) {
    const d = await ctx.json<{ window: { end: string }; zones: Record<string, any> }>(
      ctx.raw(this.repo, "main", "data/dark_detections.json"),
    );
    if (!d.zones || typeof d.zones !== "object") throw new Error("dark_detections.json: no zones");
    return compact(
      Object.entries(d.zones)
        // The control area off Rotterdam only serves the publisher to judge the false-alarm rate.
        .filter(([id]) => !id.startsWith("control-"))
        .flatMap(([, zone]) =>
          (zone.spots ?? [])
            .filter((s: any) => s.detections >= 2)
            .map((s: any) =>
              point(s.lon, s.lat, {
                title: zone.name,
                value: s.detections,
                label: `seen ${s.detections} times`,
                time: s.last,
                url: "https://globalfishingwatch.org/map",
                extra: { first_seen: s.first, days_seen: s.days },
              }),
            ),
        ),
    );
  },
});
