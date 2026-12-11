import { defineSource, type GeoFeature } from "../lib/define.ts";
import { GRADSIGNAL_REPO, gradsignalFeed, gradsignalPoint, tidy } from "./_gradsignal.ts";

export default defineSource({
  id: "serbia-power-cuts",
  name: "Planned power cuts in Serbia",
  repo: GRADSIGNAL_REPO,
  category: "infrastructure",
  theme: "energy",
  description:
    "A street or village where the Serbian power distributor has announced works that cut the electricity today or in the next days.",
  color: "#ffd23f",
  license: "unspecified",
  async collect(ctx) {
    const d = await gradsignalFeed(ctx, "electricity-srbija");
    const out = new Map<string, GeoFeature>();
    for (const n of d.notices) {
      if (!(Date.parse(n.planned_end_at) > Date.now())) continue;
      for (const l of n.locations ?? []) {
        const at = gradsignalPoint(l.geo);
        if (!at) continue;
        const place = tidy(l.street_lat) ?? l.settlement_lat ?? n.municipality_lat;
        out.set(`${at}|${n.planned_start_at}`, {
          type: "Feature",
          geometry: { type: "Point", coordinates: at },
          properties: {
            title: `Power cut: ${[...new Set([place, n.municipality_lat])].filter(Boolean).join(", ")}`,
            label: `${n.date} ${n.time_text}`,
            time: n.planned_start_at,
            url: n.source_url,
            extra: { until: n.planned_end_at?.slice(0, 16).replace("T", " ") ?? null, region: n.region ?? null },
          },
        });
      }
    }
    return [...out.values()];
  },
});
