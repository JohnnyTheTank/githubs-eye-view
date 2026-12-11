import { defineSource, type GeoFeature } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

export default defineSource({
  id: "salish-sea-ferry-routes",
  name: "Ferry routes of the Salish Sea",
  repo: "ivanoats/Salish-Sea-Ferry-Map",
  category: "transport",
  theme: "ships",
  description: "Every ferry crossing between Seattle, Vancouver Island and Vancouver, as drawn in OpenStreetMap.",
  style: "line",
  color: "#00c2ff",
  license: "unspecified",
  cadence: "static",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/salish-osm-ferry-routes.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("ferry routes: no features");
    return fc.features
      .filter((f: any) => f.geometry)
      .map(
        (f: any): GeoFeature => ({
          type: "Feature",
          geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates, 4) as any },
          properties: {
            title: f.properties.routeName ?? "Ferry route",
            extra: { operator: f.properties.operator ?? null },
          },
        }),
      );
  },
});
