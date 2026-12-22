import { compact, defineSource, type GeoFeature, num } from "../lib/define.ts";

export default defineSource({
  id: "india-fishing-zones",
  name: "Where fish are expected off India",
  repo: "pkmdinesh/indiaoceanwatch",
  category: "nature",
  theme: "ships",
  description:
    "A line in the sea off India where the ocean institute INCOIS expects shoals of fish today, judging by water colour and temperature.",
  unit: "km long",
  color: "#35e0c2",
  style: "line",
  license: "Source: INCOIS, Ministry of Earth Sciences, Government of India; repo GPL-3.0",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/pfz-lines.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("pfz-lines.geojson: no features");
    return compact<GeoFeature>(
      fc.features.map((f: any) => {
        if (f.geometry?.type !== "MultiLineString" && f.geometry?.type !== "LineString") return undefined;
        const p = f.properties ?? {};
        const km = num(p.Length);
        const day = num(p.Julian_day);
        const time =
          day !== undefined && num(p.Year) ? new Date(Date.UTC(p.Year, 0, day)).toISOString().slice(0, 10) : undefined;
        return {
          type: "Feature",
          geometry: f.geometry,
          properties: {
            title: "Potential fishing zone",
            value: km === undefined ? undefined : Math.round(km),
            label: km === undefined ? undefined : `${Math.round(km)} km long`,
            time: time ?? fc.generatedAt,
            url: "https://incois.gov.in/",
            key: String(p.UID),
          },
        };
      }),
    );
  },
});
