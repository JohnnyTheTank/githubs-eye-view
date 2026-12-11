import { compact, defineSource, num, pick, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

const WINDOW_DAYS = 90;

export default defineSource({
  id: "france-burnt-areas",
  name: "Burnt areas seen by satellite (France)",
  repo: "r0bp3nguin/brulis",
  category: "nature",
  theme: "hazards",
  description: "A fire of the past 90 days in France and the area it burnt, estimated from satellite images.",
  unit: "hectares",
  color: "#ff8a3d",
  license: "etalab-2.0",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "site/data/feux.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("feux.geojson: no features");
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties;
        if (String(p.debut) < cutoff) return undefined;
        // The marker sits in the middle of the largest part of the perimeter.
        const polys = f.geometry?.type === "Polygon" ? [f.geometry.coordinates] : f.geometry?.coordinates;
        const ring = polys?.map((poly: any) => poly[0]).sort((a: any, b: any) => b.length - a.length)[0];
        if (!ring?.length) return undefined;
        const [lon, lat] = ringCentroid(ring);
        const hectares = num(p.surface_ha);
        const measured = p.statut === "mesure";
        return point(lon, lat, {
          title: p.feu,
          value: hectares,
          label: hectares === undefined ? undefined : `${Math.round(hectares)} ha${measured ? "" : " (estimate)"}`,
          time: p.debut,
          url: "https://github.com/r0bp3nguin/brulis",
          extra: pick({ last_hotspot: p.fin, thermal_hotspots: p.n_points_chauds, measured_on_images: measured }, [
            "last_hotspot",
            "thermal_hotspots",
            "measured_on_images",
          ]),
        });
      }),
    );
  },
});
