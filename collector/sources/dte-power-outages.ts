import { compact, defineSource, num, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "dte-power-outages",
  name: "Power cuts in southeast Michigan (DTE)",
  repo: "wadamcI/dte-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A current power cut of DTE Energy, placed at the middle of the affected area.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "dte/outages.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("outages.geojson: no features");
    // Three decimals (about 100 m), so that a single-customer area does not point at a house.
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties;
        const customers = num(p.NUM_CUST);
        const ring = f.geometry?.type === "Polygon" ? f.geometry.coordinates[0] : f.geometry?.coordinates?.[0]?.[0];
        if (!customers || !ring) return undefined;
        const [lon, lat] = ringCentroid(ring);
        return point(round(lon), round(lat), {
          title: "Power cut",
          value: customers,
          label: `${customers} customer${customers === 1 ? "" : "s"}`,
          time: p.OFF_DTTM ? new Date(p.OFF_DTTM).toISOString() : undefined,
          key: p.JOB_ID,
          extra: {
            cause: p.CAUSE ?? null,
            estimated_restoration: p.EST_REP_DTTM ? new Date(p.EST_REP_DTTM).toISOString() : null,
          },
        });
      }),
    );
  },
});
