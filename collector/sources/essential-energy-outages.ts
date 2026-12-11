import { defineSource, type GeoFeature, num, pick } from "../lib/define.ts";

/** "04/12/2026 16:12:49" (day first, NSW time) → ISO string. */
function auDate(s: string | undefined): string | undefined {
  const m = /(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})/.exec(s ?? "");
  if (!m) return undefined;
  const d = new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6]}+11:00`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** The KML description is a small HTML table: <span>Label:</span>value. */
function fields(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  out.id = /<h2>(.*?)<\/h2>/.exec(html)?.[1] ?? "";
  for (const m of html.matchAll(/<span>([^<]+?):<\/span>([^<]*)/g)) out[m[1].trim()] = m[2].trim();
  return out;
}

export default defineSource({
  id: "essential-energy-outages",
  name: "Essential Energy outages (NSW)",
  repo: "drzax/ausgrid-outages",
  category: "infrastructure",
  theme: "energy",
  description:
    "The area of a current power outage in Essential Energy's network across regional New South Wales, Australia.",
  unit: "customers out",
  style: "fill",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "essential-energy.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("essential-energy.geojson: no features");
    const out: GeoFeature[] = [];
    for (const f of fc.features) {
      const geoms = f.geometry?.type === "GeometryCollection" ? f.geometry.geometries : [f.geometry];
      // Each incident is a polygon plus a marker point; keep the polygon(s).
      const polys = (geoms ?? []).filter((g: any) => g?.type === "Polygon" || g?.type === "MultiPolygon");
      if (!polys.length) continue;
      const geometry =
        polys.length === 1
          ? polys[0]
          : {
              type: "MultiPolygon",
              coordinates: polys.flatMap((g: any) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates)),
            };
      const d = fields(f.properties?.Description ?? "");
      const customers = num(d["No. of Customers affected"]);
      out.push({
        type: "Feature",
        geometry,
        properties: {
          title: `Outage ${d.id || ""}`.trim(),
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: auDate(d["Time Off"]),
          url: "https://www.essentialenergy.com.au/outages-and-faults/power-outages",
          extra: pick(
            {
              reason: d.Reason,
              time_off: auDate(d["Time Off"]),
              estimated_time_on: auDate(d["Est. Time On"]),
              last_updated: auDate(d["Last Updated"]),
            },
            ["reason", "time_off", "estimated_time_on", "last_updated"],
          ),
        },
      });
    }
    return out;
  },
});
