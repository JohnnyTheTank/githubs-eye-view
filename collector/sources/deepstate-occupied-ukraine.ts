import { defineSource } from "../lib/define.ts";

/** One file per day: data/deepstatemap_data_YYYYMMDD.geojson. */
const LOOKBACK_DAYS = 10;

export default defineSource({
  id: "deepstate-occupied-ukraine",
  name: "Russian-occupied Ukraine (DeepState)",
  repo: "cyterat/deepstate-map-data",
  category: "society",
  theme: "security",
  description: "Today's Russian-occupied territory of Ukraine as mapped by the DeepState project.",
  style: "fill",
  color: "#ff2d55",
  license: "GPL-3.0",
  async collect(ctx) {
    for (let back = 0; back < LOOKBACK_DAYS; back++) {
      const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
      let fc: any;
      try {
        fc = await ctx.json(ctx.raw(this.repo, "main", `data/deepstatemap_data_${day.replaceAll("-", "")}.geojson`));
      } catch {
        continue;
      }
      const polygons: any[] = [];
      for (const f of fc?.features ?? []) {
        if (f.geometry?.type === "MultiPolygon") polygons.push(...f.geometry.coordinates);
        else if (f.geometry?.type === "Polygon") polygons.push(f.geometry.coordinates);
      }
      if (polygons.length === 0) throw new Error(`DeepState ${day}: no polygons`);
      // Drop the altitude some vertices carry.
      const coordinates = polygons.map((p) => p.map((ring: number[][]) => ring.map(([x, y]) => [x, y])));
      return [
        {
          type: "Feature" as const,
          geometry: { type: "MultiPolygon" as const, coordinates: coordinates as [number, number][][][] },
          properties: {
            title: "Russian-occupied territory of Ukraine",
            time: day,
            url: "https://deepstatemap.live/en",
          },
        },
      ];
    }
    throw new Error(`DeepState: no daily file in the last ${LOOKBACK_DAYS} days`);
  },
});
