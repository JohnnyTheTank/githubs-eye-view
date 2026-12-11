import { defineSource, type GeoFeature, num } from "../lib/define.ts";
import { roundCoords } from "../lib/geo.ts";

const LEVELS = ["", "Low", "Moderate", "Considerable", "High", "Very high"];
const BULLETINS = [
  { file: "slf", service: "WSL Institute for Snow and Avalanche Research SLF", url: "https://www.slf.ch" },
  { file: "euregio", service: "Euregio avalanche report", url: "https://avalanche.report" },
  { file: "kaernten", service: "Avalanche warning service Carinthia", url: "https://avalanche.report" },
];

export default defineSource({
  id: "alpine-avalanche-danger",
  name: "Alpine avalanche danger",
  repo: "purple-lettuce/Bergbedingungen",
  category: "nature",
  theme: "hazards",
  description: "Today's avalanche danger level for a warning region in Switzerland, Austria or northern Italy.",
  unit: "danger level 1-5",
  style: "fill",
  color: "#ff9f1c",
  license: "CC-BY-4.0 (SLF, Euregio and Carinthia avalanche services)",
  async collect(ctx) {
    const out: GeoFeature[] = [];
    for (const { file, service, url } of BULLETINS) {
      const path = `data/avalanche/${file}`;
      const report = await ctx.json(ctx.raw(this.repo, "main", `${path}.json`));
      const shapes = await ctx.json(ctx.raw(this.repo, "main", `${path}_regions.geojson`));
      if (!report?.regions || !Array.isArray(shapes?.features)) throw new Error(`${path}: unexpected format`);
      // Bulletins are daily; one that ran out more than a day ago says nothing about today.
      if (!(Date.parse(report.validity_period?.end) > Date.now() - 36 * 3_600_000)) continue;
      for (const f of shapes.features) {
        const region = report.regions[f.properties?.region_id];
        const bulletin = region && report.bulletins?.[region.bulletin];
        const level = num(bulletin?.max_level);
        if (!level || !LEVELS[level]) continue;
        out.push({
          type: "Feature",
          geometry: {
            type: f.geometry.type,
            coordinates: roundCoords(f.geometry.coordinates, 3),
          } as GeoFeature["geometry"],
          properties: {
            title: `Avalanche danger: ${region.name}`,
            value: level,
            label: `${level} - ${LEVELS[level]}`,
            time: bulletin.publication_time,
            url,
            extra: { country: region.country ?? null, valid_until: report.validity_period.end, service },
          },
        });
      }
    }
    return out;
  },
});
