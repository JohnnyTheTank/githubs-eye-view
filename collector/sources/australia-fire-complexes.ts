import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "australia-fire-complexes",
  name: "Fire complexes in Australia (satellite)",
  repo: "WvR-Spatial/FireWatch",
  category: "nature",
  theme: "hazards",
  description:
    "A cluster of satellite fire detections in Australia seen in the past two days. Positions and areas are rough estimates, not for use in an emergency.",
  unit: "peak fire radiative power, MW",
  color: "#ff6a3d",
  license: "NASA FIRMS (LANCE/ESDIS), free use with attribution; code MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/fires.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("fires.geojson is not a FeatureCollection");
    // The file covers seven days; `last_seen` is a UTC date without a time.
    const cutoff = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        if (!(p.last_seen >= cutoff)) return undefined;
        const lat = num(p.lat);
        const lon = num(p.lon);
        // The area searched reaches into Papua New Guinea and Timor, north of Cape York.
        if (lat === undefined || lat > -10.5) return undefined;
        const peak = num(p.frp_max);
        return point(lon, lat, {
          title: "Fire complex",
          value: peak,
          label: peak === undefined ? undefined : `${Math.round(peak)} MW at its peak`,
          time: p.last_seen,
          // `fid` is renumbered in every run, and the centre moves a little as a fire spreads.
          key: lon === undefined ? undefined : `${lat.toFixed(1)},${lon.toFixed(1)}`,
          extra: {
            estimated_area_km2: num(p.area_km2) ?? null,
            detections_in_7_days: num(p.n) ?? null,
            days_seen_in_7_days: Object.keys(p.daily ?? {}).length || null,
            last_seen: p.last_seen,
          },
        });
      }),
    );
  },
});
