import { compact, defineSource, type GeoFeature, num, pick } from "../lib/define.ts";

export default defineSource({
  id: "pse-power-outages",
  name: "Puget Sound Energy outages",
  repo: "richardsondev/pse-outages",
  category: "infrastructure",
  theme: "energy",
  description: "The area of a current power outage in Puget Sound Energy's network around Seattle, Washington.",
  unit: "customers out",
  style: "fill",
  color: "#ff8a3d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "outages.json"));
    if (!Array.isArray(d.PseMap)) throw new Error("outages.json: no PseMap array");
    return compact(
      d.PseMap.map((o: any): GeoFeature | undefined => {
        const ring: [number, number][] = (o.Polygon ?? [])
          .map((p: any) => [num(p.Longitude), num(p.Latitude)])
          .filter((c: any[]) => c[0] !== undefined && c[1] !== undefined);
        if (ring.length < 3) return undefined;
        if (ring[0][0] !== ring.at(-1)![0] || ring[0][1] !== ring.at(-1)![1]) ring.push(ring[0]);
        const attrs: Record<string, string> = {};
        for (const a of o.DataProvider?.Attributes ?? []) attrs[a.RefName] = a.Value;
        const poi = o.DataProvider?.PointOfInterest ?? {};
        const customers = num(attrs["Customers impacted"]);
        return {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [ring] },
          properties: {
            title: `${poi.PlannedOutage ? "Planned outage" : "Outage"}: ${poi.Title ?? "PSE"}`,
            value: customers,
            label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
            url: "https://www.pse.com/en/outage/outage-map",
            extra: pick(
              {
                status: attrs.Status,
                cause: attrs.Cause,
                started: attrs.StartDate,
                estimated_restoration: attrs["Est. Restoration time"],
                last_update: attrs.LastUpdated,
                outage_id: attrs.OutageEventId,
              },
              ["status", "cause", "started", "estimated_restoration", "last_update", "outage_id"],
            ),
          },
        };
      }),
    );
  },
});
