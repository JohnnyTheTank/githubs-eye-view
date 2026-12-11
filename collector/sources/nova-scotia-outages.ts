import { compact, defineSource, type GeoFeature, num, pick } from "../lib/define.ts";
import { decodePolyline } from "../lib/geo.ts";

export default defineSource({
  id: "nova-scotia-outages",
  name: "Nova Scotia Power outages",
  repo: "danp/nspoweroutages",
  category: "infrastructure",
  theme: "energy",
  description: "A current power outage in Nova Scotia, Canada, as shown on Nova Scotia Power's outage map.",
  unit: "customers out",
  color: "#3dffb0",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/outages.json"));
    if (!Array.isArray(rows)) throw new Error("outages.json: expected an array");
    return compact(
      rows.map((o): GeoFeature | undefined => {
        // geom.p holds Google encoded polylines: one vertex is a point, more is an outage area.
        const rings = (o.geom?.p ?? []).map((s: string) => decodePolyline(s));
        const first: [number, number][] | undefined = rings[0];
        if (!first?.length) return undefined;
        const customers = num(o.desc?.cust_a?.val);
        const props = {
          title: o.desc?.cluster ? "Outage cluster" : "Power outage",
          value: customers,
          // The utility masks small numbers ("masked": true means "up to this many").
          label:
            customers !== undefined
              ? `${o.desc?.cust_a?.masked ? "≤ " : ""}${customers} customer${customers === 1 ? "" : "s"}`
              : undefined,
          time: o.desc?.start
            ? new Date(o.desc.start.replace(/([+-]\d{2})(\d{2})$/, "$1:$2")).toISOString()
            : undefined,
          url: "https://outagemap.nspower.ca/",
          extra: pick({ cause: o.desc?.cause, started: o.desc?.start, estimated_restoration: o.desc?.etr }, [
            "cause",
            "started",
            "estimated_restoration",
          ]),
        };
        if (first.length === 1) {
          return { type: "Feature", geometry: { type: "Point", coordinates: first[0] }, properties: props };
        }
        // Areas are drawn as their centre point so the layer stays a single point style.
        const c = first.reduce((acc, p) => [acc[0] + p[0] / first.length, acc[1] + p[1] / first.length], [0, 0]);
        return { type: "Feature", geometry: { type: "Point", coordinates: [c[0], c[1]] }, properties: props };
      }),
    );
  },
});
