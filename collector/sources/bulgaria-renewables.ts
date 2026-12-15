import { compact, defineSource, num, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

interface RenewFeature {
  id?: string;
  geometry?: { type?: string; coordinates?: any };
  properties?: {
    id?: string;
    name?: string;
    mw?: number;
    technology?: string;
    status?: string;
    statusLabel?: string;
    source?: string;
  };
}

function centerOf(g: RenewFeature["geometry"]): [number, number] | undefined {
  if (!g?.coordinates) return undefined;
  if (g.type === "Point") return g.coordinates as [number, number];
  if (g.type === "Polygon" && Array.isArray(g.coordinates[0])) return ringCentroid(g.coordinates[0]);
  if (g.type === "MultiPolygon" && Array.isArray(g.coordinates[0]?.[0])) return ringCentroid(g.coordinates[0][0]);
  return undefined;
}

export default defineSource({
  id: "bulgaria-renewables",
  name: "Renewable power plants (Bulgaria)",
  repo: "TopperBG/TopperBG.github.io",
  category: "infrastructure",
  theme: "energy",
  description: "A wind, solar or other renewable power plant in Bulgaria with its capacity in megawatts.",
  color: "#4ade80",
  unit: "MW",
  license: "OpenStreetMap (ODbL) & public registry data; repo unspecified",
  cadence: "weekly",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: RenewFeature[] }>(
      ctx.raw(this.repo, "main", "map/data/bg-renewables-cache-v1.geojson"),
    );
    if (!Array.isArray(fc.features)) throw new Error("Expected features in bg-renewables-cache-v1.geojson");
    return compact(
      fc.features.map((f) => {
        const c = centerOf(f.geometry);
        if (!c) return undefined;
        const p = f.properties ?? {};
        const mw = num(p.mw);
        const tech = p.technology ?? undefined;
        return point(c[0], c[1], {
          title: p.name || p.id || "Renewable plant",
          value: mw,
          label: mw !== undefined ? `${mw} MW${tech ? ` · ${tech}` : ""}` : tech,
          key: p.id ?? f.id,
          extra: {
            capacity_mw: mw ?? null,
            technology: tech ?? null,
            status: p.statusLabel ?? p.status ?? null,
            source: p.source ?? null,
          },
        });
      }),
    );
  },
});
