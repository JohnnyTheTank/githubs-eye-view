import { eciToGeodetic, gstime, json2satrec, propagate } from "satellite.js";
import { defineSource, type GeoFeature } from "../lib/define.ts";

/** The four great fragmentation events that CelesTrak publishes as separate groups. */
const CLOUDS: Record<string, string> = {
  "fengyun-1c-debris": "Fengyun-1C, destroyed by a missile test in 2007",
  "cosmos-2251-debris": "Cosmos 2251, hit by a satellite in 2009",
  "iridium-33-debris": "Iridium 33, hit by a dead satellite in 2009",
  "cosmos-1408-debris": "Cosmos 1408, destroyed by a missile test in 2021",
};

export default defineSource({
  id: "space-debris",
  name: "Space debris clouds",
  repo: "satvisorcom/satvisor-data",
  category: "transport",
  theme: "space",
  description:
    "Where a tracked fragment of one of four big orbital break-ups is right now (the point on Earth directly below it).",
  unit: "km altitude",
  color: "#c9c2b0",
  license: "unspecified",
  async collect(ctx) {
    const now = new Date();
    const gmst = gstime(now);
    const out: GeoFeature[] = [];
    for (const [file, event] of Object.entries(CLOUDS)) {
      const list = await ctx.json(ctx.raw(this.repo, "master", `celestrak/json/${file}.json`));
      if (!Array.isArray(list)) throw new Error(`${file}.json: not an array`);
      for (const el of list) {
        // Elements older than a month drift too far to be worth drawing.
        if (now.getTime() - Date.parse(`${el.EPOCH}Z`) > 30 * 86_400_000) continue;
        try {
          const pv = propagate(json2satrec(el), now);
          if (!pv || typeof pv.position !== "object") continue;
          const geo = eciToGeodetic(pv.position, gmst);
          const lon = (((geo.longitude * 180) / Math.PI + 540) % 360) - 180;
          const lat = (geo.latitude * 180) / Math.PI;
          if (!Number.isFinite(lon) || !Number.isFinite(lat) || !(geo.height >= 80)) continue;
          out.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [lon, lat] },
            properties: {
              title: `${el.OBJECT_NAME} #${el.NORAD_CAT_ID}`,
              value: Math.round(geo.height),
              label: `${Math.round(geo.height)} km up`,
              time: now.toISOString(),
              url: `https://celestrak.org/satcat/table-satcat.php?CATNR=${el.NORAD_CAT_ID}`,
              extra: { from: event, object_id: el.OBJECT_ID, inclination_deg: el.INCLINATION },
            },
          });
        } catch {
          // Bad element set: skip this fragment.
        }
      }
    }
    if (!out.length) throw new Error("no debris fragment could be propagated");
    return out.slice(0, 3000);
  },
});
