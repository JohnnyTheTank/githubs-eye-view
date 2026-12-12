import { defineSource, type GeoFeature, MAX_FEATURES, num } from "../lib/define.ts";

export default defineSource({
  id: "gps-jamming",
  name: "GPS jamming (daily)",
  repo: "glebprokopchuk/gps-jamming-daily",
  category: "infrastructure",
  theme: "flights",
  description:
    "A 0.5° square where many aircraft reported degraded GPS accuracy yesterday (gpsjam.org method on adsb.lol data), a common sign of jamming or spoofing.",
  unit: "% aircraft affected",
  style: "fill",
  color: "#ff2e88",
  license: "ODbL 1.0, derived from adsb.lol data; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/latest.json"));
    if (!Array.isArray(d.squares)) throw new Error("latest.json: no squares");
    const size = num(d.method?.cellDegrees) ?? 0.5;
    const out: GeoFeature[] = [];
    for (const s of d.squares) {
      const south = num(s.south);
      const west = num(s.west);
      const pct = num(s.percent);
      if (south === undefined || west === undefined || pct === undefined) continue;
      // Cells are given by their south-west corner.
      const ring: [number, number][] = [
        [west, south],
        [west + size, south],
        [west + size, south + size],
        [west, south + size],
        [west, south],
      ];
      out.push({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: {
          title: `GPS interference near ${(south + size / 2).toFixed(2)}°, ${(west + size / 2).toFixed(2)}°`,
          value: pct,
          label: `${pct}% of ${s.aircraft} aircraft`,
          time: d.date,
          url: "https://gpsjam.org/",
          extra: { level: s.level ?? null, aircraft: num(s.aircraft) ?? null, affected: num(s.bad) ?? null },
        },
      });
    }
    // Over the feature cap the weakest squares are dropped.
    return out.sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0)).slice(0, MAX_FEATURES);
  },
});
