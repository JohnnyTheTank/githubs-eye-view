import { defineSource, type GeoFeature, num, point, validLonLat } from "../lib/define.ts";

/** Grid cell in degrees (about 2 km): single tickets would point at individual homes. */
const CELL = 0.02;

export default defineSource({
  id: "florida-power-outages",
  name: "Florida power outages (FPL)",
  repo: "simonw/scrape-florida-outages",
  category: "infrastructure",
  theme: "energy",
  description: "Customers currently without power in a small area of Florida, from Florida Power & Light's outage map.",
  unit: "customers without power",
  color: "#ff9f43",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "fplmaps.com/StormFeedRestoration.json"));
    if (!Array.isArray(d.outages)) throw new Error("StormFeedRestoration.json: no outages");
    // "12/10/2026 08:47 PM EST"
    const stamp = (s: string) => Date.parse(s.replace(/ E[SD]T$/, " GMT-0500"));
    const newest = Math.max(...d.outages.map((o: any) => stamp(String(o.lastUpdated))).filter(Number.isFinite));
    if (d.outages.length && !(Date.now() - newest < 3 * 86_400_000)) throw new Error("outage list is stale");
    const cells = new Map<string, { lon: number; lat: number; customers: number; n: number; causes: Set<string> }>();
    for (const o of d.outages) {
      const at = validLonLat(o.lng, o.lat);
      if (!at) continue;
      const lon = (Math.floor(at[0] / CELL) + 0.5) * CELL;
      const lat = (Math.floor(at[1] / CELL) + 0.5) * CELL;
      const key = `${lon.toFixed(2)}|${lat.toFixed(2)}`;
      const c = cells.get(key) ?? { lon, lat, customers: 0, n: 0, causes: new Set<string>() };
      c.customers += num(o.customersAffected) ?? 0;
      c.n++;
      if (o.Cause) c.causes.add(String(o.Cause));
      cells.set(key, c);
    }
    const out: GeoFeature[] = [];
    for (const c of cells.values()) {
      const f = point(Math.round(c.lon * 100) / 100, Math.round(c.lat * 100) / 100, {
        title: "Power outage, Florida",
        value: c.customers,
        label: `${c.customers} customers`,
        time: new Date(newest).toISOString(),
        url: "https://www.fplmaps.com/",
        extra: { outages: c.n, causes: [...c.causes].slice(0, 3).join(", ") || null },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
