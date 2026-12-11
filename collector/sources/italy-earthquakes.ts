import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "italy-earthquakes",
  name: "Earthquakes (Italy, INGV)",
  repo: "Fr4m3/terremoti",
  category: "nature",
  theme: "hazards",
  description: "An earthquake recorded by INGV in and around Italy during the past 48 hours.",
  unit: "magnitude",
  color: "#ff6f91",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "terremoti.json"));
    if (!Array.isArray(d?.events)) throw new Error("terremoti.json has no events array");
    // The file also holds the maintainer's home address and distances to it; only the events are used.
    return compact(
      d.events.map((e: any) =>
        point(e.lon, e.lat, {
          title: e.place || "Earthquake",
          value: e.mag,
          label: `${e.magType ?? "M"} ${e.mag}`,
          // INGV times are UTC without a zone suffix.
          time: /[zZ+]/.test(String(e.time).slice(10)) ? e.time : `${e.time}Z`,
          url: e.id ? `https://terremoti.ingv.it/event/${e.id}` : undefined,
          extra: { depth_km: e.depth ?? null, type: e.type ?? null },
        }),
      ),
    );
  },
});
