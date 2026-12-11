import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "singapore-speed-cameras",
  name: "Speed cameras in Singapore",
  repo: "cielworking/sg-speed-camera-data",
  category: "transport",
  theme: "transit",
  description: "A speed enforcement camera location published by the Singapore Police Force.",
  color: "#ffe14d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/speed_cameras.json"));
    return compact(
      (d.cameras as any[]).map((c) =>
        point(c.longitude, c.latitude, {
          title: String(c.location).replace(/^\d+\s+/, ""),
          time: d.source_updated_at,
          url: d.source,
          extra: { category: c.category },
        }),
      ),
    );
  },
});
