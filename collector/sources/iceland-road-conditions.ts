import { compact, defineSource, type GeoFeature } from "../lib/define.ts";

/** How bad a condition is, for the line width. Sections without a report ("unknown") are left out. */
const SEVERITY: Record<string, number> = {
  no_reported_restriction: 0,
  spots_of_ice: 1,
  weight_restriction: 1,
  slippery: 2,
  snow: 2,
  restriction: 3,
  extremely_slippery: 3,
  closed: 4,
};

export default defineSource({
  id: "iceland-road-conditions",
  name: "Road conditions in Iceland",
  repo: "lovemonlin/iceland-aurora-cloud",
  category: "transport",
  theme: "transit",
  description: "A road section in Iceland with its reported condition: clear, icy, snowy, slippery or impassable.",
  unit: "severity (0 clear, 4 impassable)",
  color: "#ffb347",
  style: "line",
  license: "Based on information provided by the Icelandic Road and Coastal Administration (IRCA); repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "road-conditions.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("road-conditions.geojson: no features");
    return compact<GeoFeature>(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        if (!(p.status in SEVERITY)) return undefined;
        if (f.geometry?.type !== "LineString" && f.geometry?.type !== "MultiLineString") return undefined;
        return {
          type: "Feature",
          geometry: f.geometry,
          properties: {
            title: p.road_number ? `${p.name} (road ${p.road_number})` : p.name,
            value: SEVERITY[p.status],
            label: p.description_en,
            time: p.updated_at,
            url: "https://umferdin.is/en",
            key: p.id,
          },
        };
      }),
    );
  },
});
