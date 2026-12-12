import { defineSource, type GeoFeature } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

const RULES: Record<string, string> = {
  PROHIBITED: "No drone flights",
  REQ_AUTHORISATION: "Authorisation required",
  CONDITIONAL: "Conditions apply",
  NO_RESTRICTION: "No restriction",
};

export default defineSource({
  id: "bulgaria-drone-zones",
  name: "Bulgarian drone zones",
  repo: "MartinovEm/drone-zones-bg",
  category: "infrastructure",
  theme: "flights",
  description: "A zone where drone flights in Bulgaria are banned or restricted, from the civil aviation authority.",
  style: "fill",
  color: "#ff4d6d",
  license:
    "Public information (attribution required), source: Bulgarian Civil Aviation Administration (ГД ГВА, uas.caa.bg); code GPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/bgr_zones_current.json"));
    if (!Array.isArray(d?.features)) throw new Error("bgr_zones_current.json: no features array");
    const out: GeoFeature[] = [];
    for (const z of d.features) {
      const rule = RULES[z.restriction] ?? z.restriction;
      for (const g of z.geometry ?? []) {
        const shape = g.horizontalProjection;
        if (shape?.type !== "Polygon") continue;
        // Contact details of the zone authorities name people and are left out on purpose.
        out.push({
          type: "Feature",
          geometry: { type: "Polygon", coordinates: roundCoords(shape.coordinates, 4) as [number, number][][] },
          properties: {
            title: `Drone zone ${z.name || z.identifier}`,
            label: rule,
            time: d.changed,
            extra: {
              rule,
              from_height_m: g.lowerLimit ?? null,
              up_to_height_m: g.upperLimit ?? null,
            },
          },
        });
      }
    }
    return out;
  },
});
