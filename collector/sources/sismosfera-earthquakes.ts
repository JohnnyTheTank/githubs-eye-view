import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "sismosfera-earthquakes",
  name: "Earthquakes worldwide (Sismosfera)",
  repo: "Guillermo-Andreae/sismosfera-open-seismic-data",
  category: "nature",
  theme: "hazards",
  description:
    "One of the 500 most recent earthquakes worldwide, cross-checked between USGS, EMSC and national networks.",
  unit: "magnitude",
  color: "#e85dff",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/sismos-recientes.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat, depth] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: p.place || "Earthquake",
          value: p.mag,
          label: `M${p.mag}`,
          time: p.time_utc,
          url: p.url,
          extra: { depth_km: p.depth_km ?? depth ?? null, agency: p.source ?? null, tsunami: p.tsunami === 1 },
        });
      }),
    );
  },
});
