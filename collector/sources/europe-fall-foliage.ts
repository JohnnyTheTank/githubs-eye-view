import { defineSource, type GeoFeature } from "../lib/define.ts";

/** Stages from batch/model.py in the source repo; green and bare cells are left out. */
const STAGES: Record<string, number> = { early: 1, near_peak: 2, peak: 3, past_peak: 2 };

export default defineSource({
  id: "europe-fall-foliage",
  name: "Autumn colours forecast (Europe)",
  repo: "konradpab/fall-foliage-tracker",
  category: "nature",
  theme: "environment",
  description:
    "A half-degree grid cell where the leaves are forecast to be colouring, at peak or just past peak today.",
  unit: "1 = early, 2 = near/past peak, 3 = peak",
  style: "fill",
  color: "#ff8c1a",
  license: "Weather data by Open-Meteo.com (CC BY 4.0), elevation Copernicus DEM; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/forecast.json"));
    if (!Array.isArray(d?.cells)) throw new Error("forecast.json has no cells");
    const half = (Number(d.step) || 0.5) / 2;
    const out: GeoFeature[] = [];
    for (const c of d.cells) {
      const v = STAGES[c.state];
      if (!v) continue;
      // Cell id "lat,lon" is the centre of the cell.
      const [lat, lon] = String(c.id).split(",").map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      out.push({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [lon - half, lat - half],
              [lon + half, lat - half],
              [lon + half, lat + half],
              [lon - half, lat + half],
              [lon - half, lat - half],
            ],
          ],
        },
        properties: {
          title: `Foliage: ${String(c.state).replace(/_/g, " ")}`,
          value: v,
          label: String(c.state).replace(/_/g, " "),
          time: c.updated ?? d.today,
          extra: { peak_from: c.peak_start, peak: c.peak, past_peak_from: c.past_peak, confidence: c.confidence },
        },
      });
    }
    return out;
  },
});
