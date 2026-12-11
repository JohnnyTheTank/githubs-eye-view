import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-road-cameras",
  name: "Road cameras along US highways",
  repo: "bzsasson/traffic-camera-sources",
  category: "infrastructure",
  theme: "transit",
  description: "A public traffic or mountain-pass camera of a US road agency (a sample of up to 200 per state).",
  color: "#7de2d1",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/cameras.geojson"));
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.name,
          time: fc.generated_at,
          url: p.official_url || undefined,
          extra: { road: p.route ?? null, state: p.state ?? null, agency: p.attribution ?? null },
        });
      }),
    );
  },
});
