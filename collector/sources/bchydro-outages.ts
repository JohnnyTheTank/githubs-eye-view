import { compact, defineSource, type GeoFeature, num, pick } from "../lib/define.ts";

export default defineSource({
  id: "bchydro-outages",
  name: "BC Hydro outages",
  repo: "outages/bchydro-outages",
  category: "infrastructure",
  theme: "energy",
  description: "The area of a current power outage in British Columbia, Canada, as mapped by BC Hydro.",
  unit: "customers out",
  style: "fill",
  color: "#4dc3ff",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "bchydro-outages.json"));
    if (!Array.isArray(rows)) throw new Error("bchydro-outages.json: expected an array");
    const iso = (ms: unknown) => (num(ms) ? new Date(num(ms)!).toISOString() : undefined);
    return compact(
      rows.map((o): GeoFeature | undefined => {
        // polygon is a flat [lon, lat, lon, lat, …] list.
        const flat: number[] = o.polygon ?? [];
        const ring: [number, number][] = [];
        for (let i = 0; i + 1 < flat.length; i += 2) ring.push([flat[i], flat[i + 1]]);
        if (ring.length < 3) return undefined;
        if (ring[0][0] !== ring.at(-1)![0] || ring[0][1] !== ring.at(-1)![1]) ring.push(ring[0]);
        const customers = num(o.numCustomersOut);
        return {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [ring] },
          properties: {
            title: `${o.municipality ?? "BC"}: ${o.area ?? "outage"}`,
            value: customers,
            label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
            time: iso(o.dateOff),
            url: "https://www.bchydro.com/power-outages/app/outage-map.html",
            extra: pick(
              {
                cause: o.cause,
                crew: o.crewStatusDescription,
                region: o.regionName,
                off_since: iso(o.dateOff),
                estimated_restoration: iso(o.crewEtr),
                last_update: iso(o.lastUpdated),
              },
              ["cause", "crew", "region", "off_since", "estimated_restoration", "last_update"],
            ),
          },
        };
      }),
    );
  },
});
