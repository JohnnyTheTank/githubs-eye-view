import { compact, defineSource, num, pick, point } from "../lib/define.ts";
import { mercatorToLonLat } from "../lib/geo.ts";

export default defineSource({
  id: "xcel-colorado-outages",
  name: "Xcel Energy outages in Colorado",
  repo: "mcmullarkey/co-xcel-outages-history",
  category: "infrastructure",
  theme: "energy",
  description: "A current power outage in Xcel Energy's Colorado network; bigger dots mean more customers affected.",
  unit: "customers out",
  color: "#b18cff",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "co-xcel-outages-v2-format.json"));
    if (!Array.isArray(rows)) throw new Error("co-xcel-outages-v2-format.json: expected an array");
    const iso = (ms: unknown) => (num(ms) ? new Date(num(ms)!).toISOString() : undefined);
    return compact(
      rows.map((r) => {
        const a = r.attributes ?? {};
        const x = num(r.geometry?.x);
        const y = num(r.geometry?.y);
        if (x === undefined || y === undefined) return undefined;
        // Geometry is Web Mercator (EPSG:3857).
        const [lon, lat] = mercatorToLonLat(x, y);
        const customers = num(a.customers);
        return point(lon, lat, {
          title: `${a.outagetype ?? "Outage"}: ${[a.city, a.county ? `${titleCase(a.county)} County` : ""].filter(Boolean).join(", ")}`,
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: iso(a.off_),
          url: "https://outagemap.xcelenergy.com/",
          extra: pick(
            {
              cause: a.cause,
              impact: a.outageimpact,
              crew: a.crewstatus,
              off_since: iso(a.off_),
              estimated_restoration: iso(a.etr),
              comments: a.comments,
            },
            ["cause", "impact", "crew", "off_since", "estimated_restoration", "comments"],
          ),
        });
      }),
    );
  },
});

function titleCase(s: string): string {
  return String(s)
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase());
}
