import { defineSource, type GeoFeature, num, pick } from "../lib/define.ts";

/** Energex serves South East Queensland, Ergon Energy the rest of the state. */
const FILES = [
  { file: "energex-unplanned.geojson", network: "Energex" },
  { file: "ergon-unplanned.geojson", network: "Ergon Energy" },
  { file: "energex-planned.geojson", network: "Energex" },
  { file: "ergon-planned.geojson", network: "Ergon Energy" },
];

const DAY = 86_400_000;

export default defineSource({
  id: "queensland-power-outages",
  name: "Queensland power outages",
  repo: "SamPetherbridge/scrape-qld-power-outages",
  category: "infrastructure",
  theme: "energy",
  description:
    "The area of a current unplanned power outage, or of planned works happening today, in the Energex and Ergon Energy networks of Queensland, Australia.",
  unit: "customers out",
  style: "fill",
  color: "#ffcf3f",
  license: "unspecified",
  async collect(ctx) {
    const now = Date.now();
    const out: GeoFeature[] = [];
    for (const { file, network } of FILES) {
      const fc = await ctx.json(ctx.raw(this.repo, "main", file));
      if (!Array.isArray(fc.features)) throw new Error(`${file}: no features`);
      for (const f of fc.features) {
        const p = f.properties ?? {};
        const g = f.geometry;
        if (!g || (g.type !== "Polygon" && g.type !== "MultiPolygon")) continue;
        const planned = p.TYPE === "PLANNED";
        const start = num(p.START);
        const fix = num(p.EST_FIX_TIME);
        // Planned works are announced weeks ahead: keep only those running about now.
        if (planned && (!start || start > now + DAY || (fix && fix < now - DAY))) continue;
        const customers = num(p.CUSTOMERS_AFFECTED);
        out.push({
          type: "Feature",
          geometry: g,
          properties: {
            title: `${planned ? "Planned" : "Unplanned"} outage: ${titleCase(p.SUBURBS ?? network)}`,
            value: customers,
            label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
            time: start ? new Date(start).toISOString() : undefined,
            extra: pick(
              {
                network,
                status: p.STATUS,
                streets: p.STREETS ? titleCase(p.STREETS) : undefined,
                reason: p.REASON,
                estimated_fix: fix ? new Date(fix).toISOString() : undefined,
                event_id: p.EVENT_ID,
              },
              ["network", "status", "streets", "reason", "estimated_fix", "event_id"],
            ),
          },
        });
      }
    }
    return out;
  },
});

function titleCase(s: string): string {
  return String(s)
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}
