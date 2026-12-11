import { compact, defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";
import { GRADSIGNAL_REPO, gradsignalFeed } from "./_gradsignal.ts";

const KINDS: Record<string, string> = {
  road_works: "road works",
  closure: "road closed",
  landslide: "landslide",
  truck_ban: "truck ban",
};

export default defineSource({
  id: "serbia-road-works",
  name: "Serbian road works and closures",
  repo: GRADSIGNAL_REPO,
  category: "transport",
  theme: "transit",
  description:
    "A place on a Serbian road or Belgrade street with current works, a closure, a landslide or a newly announced truck ban.",
  color: "#ff9440",
  // The road operator asks to be named as the source (stated in the file).
  license: "unspecified",
  async collect(ctx) {
    const d = await gradsignalFeed(ctx, "roads-srbija");
    const today = new Date().toISOString().slice(0, 10);
    const recent = Date.now() - 90 * 86_400_000;
    return compact<GeoFeature>(
      d.notices.map((n: any) => {
        // The road operator keeps years-old entries on its page: keep those with an end date still ahead,
        // or without one but published in the last three months.
        const current = n.period_to ? n.period_to >= today : Date.parse(n.date) > recent;
        if (!current || !n.center) return undefined;
        const at = validLonLat(n.center[1], n.center[0]);
        if (!at) return undefined;
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: at },
          properties: {
            title: n.title,
            label: KINDS[n.notice_type] ?? n.notice_type,
            time: n.date ?? undefined,
            url: n.source_url,
            extra: { until: n.period_to ?? null, publisher: n.publisher ?? null },
          },
        };
      }),
    );
  },
});
