import { compact, defineSource, imageUrl, point } from "../lib/define.ts";

export default defineSource({
  id: "hong-kong-traffic-cameras",
  name: "Hong Kong traffic cameras",
  repo: "HenryLok0/IT114115-FYP-EaseParkHK",
  category: "transport",
  theme: "transit",
  description: "A Transport Department roadside camera in Hong Kong; the link opens its latest still image.",
  color: "#c08cff",
  license:
    "Hong Kong Government open data (attribution required), source: Government of the HKSAR via data.gov.hk; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/cameras.json"));
    if (!Array.isArray(d.cameras?.en)) throw new Error("cameras.json: no cameras.en");
    return compact(
      d.cameras.en.map((c: any) =>
        point(c.longitude, c.latitude, {
          title: String(c.description).replace(/\s*\[[^\]]*\]$/, ""),
          url: c.url,
          image: imageUrl(c.url),
          extra: { district: c.district ?? null, region: c.region ?? null, camera: c.key ?? null },
        }),
      ),
    );
  },
});
