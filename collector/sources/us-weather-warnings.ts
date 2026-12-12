import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-weather-warnings",
  name: "US severe weather warnings",
  repo: "metacog-osint/elements",
  category: "nature",
  theme: "weather",
  description: "A severe storm, winter, wind, flood or freeze warning from the US National Weather Service.",
  color: "#ff2e88",
  license: "US public domain, source: NOAA National Weather Service; code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/nws.json"));
    if (!Array.isArray(d?.records)) throw new Error("nws.json: no records array");
    const now = Date.now();
    return compact(
      d.records.map((r: any) => {
        if (r.ends && Date.parse(r.ends) < now) return undefined;
        return point(r.lon, r.lat, {
          title: `${r.event}: ${(r.areas ?? []).slice(0, 3).join("; ")}`,
          label: r.event,
          time: r.sent,
          url: r.url,
          extra: {
            severity: r.severity ?? null,
            office: r.sender ?? null,
            until: r.ends ?? null,
            areas: (r.areas ?? []).length,
          },
        });
      }),
    );
  },
});
