import { defineSource, type GeoFeature } from "../lib/define.ts";
import { GRADSIGNAL_REPO, gradsignalFeed, gradsignalPoint, tidy } from "./_gradsignal.ts";

export default defineSource({
  id: "serbia-water-cuts",
  name: "Water cuts in Serbia",
  repo: GRADSIGNAL_REPO,
  category: "infrastructure",
  theme: "weather",
  description:
    "A street or village where a Serbian waterworks currently reports a burst pipe or announces works that stop the water.",
  color: "#4fc3ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await gradsignalFeed(ctx, "water-srbija");
    const out = new Map<string, GeoFeature>();
    for (const n of d.notices) {
      // Repairs whose announced end is more than a day past, and old notices still on a page, are left out.
      const end = Date.parse(n.estimated_restoration_at ?? n.planned_end_at);
      if (end < Date.now() - 86_400_000) continue;
      if (!(Date.parse(n.date) > Date.now() - 4 * 86_400_000)) continue;
      for (const l of n.locations ?? []) {
        const at = gradsignalPoint(l.geo);
        if (!at) continue;
        const place = tidy(l.street_lat) ?? l.settlement_lat ?? n.municipality_lat;
        out.set(`${at}`, {
          type: "Feature",
          geometry: { type: "Point", coordinates: at },
          properties: {
            title: `Water cut: ${[...new Set([place, n.municipality_lat])].filter(Boolean).join(", ")}`,
            label: n.notice_type === "fault" ? "fault" : "planned works",
            time: n.date,
            url: n.source_url,
            extra: { waterworks: n.publisher ?? null, announced_time: n.time_text || null },
          },
        });
      }
    }
    return [...out.values()];
  },
});
