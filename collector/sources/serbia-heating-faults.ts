import { defineSource, type GeoFeature } from "../lib/define.ts";
import { GRADSIGNAL_REPO, gradsignalFeed, gradsignalPoint, tidy } from "./_gradsignal.ts";

export default defineSource({
  id: "serbia-heating-faults",
  name: "Heating faults in Belgrade and Serbia",
  repo: GRADSIGNAL_REPO,
  category: "infrastructure",
  theme: "energy",
  description:
    "A street in Belgrade or another Serbian city where the district-heating company reports a fault or works that cut heating or hot water.",
  color: "#ff7043",
  license: "unspecified",
  async collect(ctx) {
    const d = await gradsignalFeed(ctx, "heating-srbija");
    const out = new Map<string, GeoFeature>();
    for (const n of d.notices) {
      for (const l of n.locations ?? []) {
        const at = gradsignalPoint(l.geo);
        if (!at) continue;
        out.set(`${at}`, {
          type: "Feature",
          geometry: { type: "Point", coordinates: at },
          properties: {
            title: `Heating fault: ${tidy(l.street_lat) ?? n.municipality_lat ?? n.region}`,
            label: n.notice_type === "fault" ? "fault" : "works",
            time: n.date,
            url: n.source_url,
            extra: { company: n.publisher ?? null, listed_since: n.listed_since ?? null },
          },
        });
      }
    }
    return [...out.values()];
  },
});
