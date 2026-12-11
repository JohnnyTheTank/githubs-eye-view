import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "qld-events",
  name: "Queensland tourism events",
  repo: "stickland-ehp/scrape-qld-events",
  category: "society",
  theme: "culture",
  description: "A public event listed by Tourism & Events Queensland for the coming days.",
  color: "#f8961e",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "events.json"));
    const hits = d?.hits?.hits;
    if (!Array.isArray(hits)) throw new Error("events.json: no hits.hits array");
    return compact(
      hits.map((h: any) => {
        const s = h._source ?? {};
        const addr = (s.addresses ?? []).find((a: any) => a.geocodeGdaLatitude && a.geocodeGdaLongitude);
        if (!addr) return undefined;
        const price = num(s.rateFrom);
        return point(addr.geocodeGdaLongitude, addr.geocodeGdaLatitude, {
          title: s.productName ?? "Event",
          label: s.nextOccurrence ? `${s.cityName ?? ""} · ${s.nextOccurrence}`.replace(/^ · /, "") : s.cityName,
          time: s.nextOccurrence ? new Date(s.nextOccurrence).toISOString() : undefined,
          url: s.pageURL ? `https://www.queensland.com${s.pageURL}` : undefined,
          extra: {
            town: s.cityName ?? null,
            region: s.areaName ?? null,
            next: s.nextOccurrence ?? null,
            until: s.frequencyEndDate ?? null,
            from_aud: s.freeEntryFlag === "1" ? 0 : (price ?? null),
          },
        });
      }),
    );
  },
});
