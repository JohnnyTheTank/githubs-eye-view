import { defineSource, type GeoFeature } from "../lib/define.ts";
import { areaGeometry } from "./_air-space.ts";

const KIND: Record<string, string> = {
  SECURITY: "Security",
  HAZARDS: "Hazard or disaster",
  VIP: "VIP movement",
  "SPACE OPERATIONS": "Space operations",
  "AIR SHOWS/SPORTS": "Air show or sports event",
  SPECIAL: "Special security",
};

export default defineSource({
  id: "us-flight-restrictions",
  name: "US temporary flight restrictions",
  repo: "ddv5725910/3DWeather-Aviation-Data",
  category: "infrastructure",
  theme: "flights",
  description:
    "Airspace where the FAA currently restricts flying: wildfires, stadiums, VIP visits, space launches and security areas.",
  unit: "ft ceiling",
  style: "fill",
  color: "#ff5e8a",
  license: "unspecified",
  async collect(ctx) {
    const js = await ctx.text(`https://github.com/${this.repo}/releases/download/aviation-live-data/tfr.js`);
    // "window.TFR_DATA={…};"
    const d = JSON.parse(js.slice(js.indexOf("=") + 1).replace(/;\s*$/, ""));
    if (!Array.isArray(d.features)) throw new Error("tfr.js: no features");
    if (Date.now() - Date.parse(d.generatedAt) > 14 * 86_400_000) throw new Error("tfr.js is stale");
    const out: GeoFeature[] = [];
    for (const f of d.features) {
      const p = f.properties;
      if (f.geometry?.type !== "Polygon" || (p.TFR_END_AT && p.TFR_END_AT < Date.now())) continue;
      const top = Number(p.UPPER_VAL);
      out.push({
        type: "Feature",
        geometry: areaGeometry(f.geometry.coordinates[0]),
        properties: {
          title: String(p.TFR_TITLE || p.NAME),
          value: Number.isFinite(top) ? (p.UPPER_UOM === "FL" ? top * 100 : top) : undefined,
          label: KIND[p.TFR_TYPE] ?? p.TFR_TYPE,
          time: p.TFR_START_AT ? new Date(p.TFR_START_AT).toISOString() : undefined,
          url: p.TFR_URL,
          extra: {
            notam: p.TFR_NOTAM,
            type: KIND[p.TFR_TYPE] ?? p.TFR_TYPE ?? null,
            until: p.TFR_END_AT
              ? new Date(p.TFR_END_AT).toISOString().slice(0, 16).replace("T", " ")
              : "further notice",
            floor_to_ceiling: `${p.LOWER_VAL} ${p.LOWER_CODE} to ${p.UPPER_VAL} ${p.UPPER_CODE}`,
          },
        },
      });
    }
    return out;
  },
});
