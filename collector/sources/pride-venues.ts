import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";
import { ringCentroid, sampleByKey } from "../lib/geo.ts";

interface OsmFeature {
  id?: string;
  geometry?: { type?: string; coordinates?: any };
  properties?: Record<string, string | undefined>;
}

function featureCoords(f: OsmFeature): [number, number] | undefined {
  const g = f.geometry;
  if (!g?.coordinates) return undefined;
  if (g.type === "Point") return g.coordinates as [number, number];
  if (g.type === "Polygon" && Array.isArray(g.coordinates[0])) return ringCentroid(g.coordinates[0]);
  if (g.type === "MultiPolygon" && Array.isArray(g.coordinates[0]?.[0])) return ringCentroid(g.coordinates[0][0]);
  return undefined;
}

export default defineSource({
  id: "pride-venues",
  name: "LGBTQ+-friendly places (OSM)",
  repo: "lumikeiju/pride-map",
  category: "society",
  theme: "culture",
  description: "A venue, bar, café or community space tagged as LGBTQ+-friendly in OpenStreetMap.",
  color: "#e879f9",
  license: "OpenStreetMap (ODbL); repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: OsmFeature[] }>(ctx.raw(this.repo, "main", "data.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("Expected features array in data.geojson");
    const chosen = sampleByKey(
      fc.features,
      MAX_FEATURES,
      (f) => f.id ?? f.properties?.["@id"] ?? f.properties?.name ?? "",
    );
    return compact(
      chosen.map((f) => {
        const c = featureCoords(f);
        if (!c) return undefined;
        const p = f.properties ?? {};
        const kind = p.amenity ?? p.shop ?? p.tourism ?? p.leisure ?? p.club;
        const lgbtq = p.lgbtq ?? p["lgbtq:primary"] ?? undefined;
        return point(c[0], c[1], {
          title: p.name || kind || "LGBTQ+-friendly venue",
          label: [kind, lgbtq ? `lgbtq=${lgbtq}` : undefined].filter(Boolean).join(" · ") || undefined,
          url: p.website && /^https?:\/\//.test(p.website) ? p.website : undefined,
          key: f.id ?? p["@id"],
          extra: {
            kind: kind ?? null,
            lgbtq: lgbtq ?? null,
            city: p["addr:city"] ?? null,
          },
        });
      }),
    );
  },
});
