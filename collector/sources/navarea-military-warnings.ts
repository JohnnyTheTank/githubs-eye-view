import { compact, defineSource, point } from "../lib/define.ts";

/** Warning categories about military activity and security; the rest is routine seamanship news. */
const KINDS: Record<string, string> = {
  military: "Military exercise",
  launch: "Rocket or missile launch",
  mines: "Mines",
  piracy: "Piracy",
  security: "Security threat",
  gnss: "GNSS interference",
  restricted_area: "Restricted area",
};

/** All [lon, lat] vertices of any GeoJSON geometry. */
function vertices(g: any): [number, number][] {
  if (!g) return [];
  if (g.type === "GeometryCollection") return g.geometries.flatMap(vertices);
  const out: [number, number][] = [];
  const walk = (c: any) => {
    if (typeof c?.[0] === "number") out.push([c[0], c[1]]);
    else for (const x of c ?? []) walk(x);
  };
  walk(g.coordinates);
  return out;
}

export default defineSource({
  id: "navarea-military-warnings",
  name: "Naval warnings: exercises, launches, mines",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "ships",
  description: "A sea area under a current navigational warning for military exercises, launches, mines or piracy.",
  color: "#ff3cac",
  license: "US public domain, source: National Geospatial-Intelligence Agency (NGA); code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/navarea.json"));
    if (!Array.isArray(d?.warnings)) throw new Error("navarea.json: no warnings array");
    return compact(
      d.warnings.map((w: any) => {
        const kind = KINDS[w.category];
        if (!kind) return undefined;
        const v = vertices(w.geometry);
        if (v.length === 0) return undefined;
        // Areas crossing the date line would average to the wrong side of the world.
        const lons = v.map((p) => p[0]);
        const wraps = Math.max(...lons) - Math.min(...lons) > 180;
        const use = wraps ? v.slice(0, 1) : v;
        const lon = use.reduce((s, p) => s + p[0], 0) / use.length;
        const lat = use.reduce((s, p) => s + p[1], 0) / use.length;
        return point(lon, lat, {
          title: `${kind}: ${w.place || w.sea || w.area}`,
          label: kind,
          extra: {
            warning: w.number,
            sea: w.sea ?? null,
            issued: w.issued ?? null,
            text: String(w.headline ?? "").slice(0, 197),
          },
        });
      }),
    );
  },
});
