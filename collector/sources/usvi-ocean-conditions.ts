import { compact, defineSource, type GeoFeature, pick, point } from "../lib/define.ts";

/**
 * Approximate centres of NOAA Coral Reef Watch 5 km pixels named in the dashboard
 * (hand-placed off each island's named coast). The regional virtual station is skipped.
 */
const CORAL_PIXELS: Record<string, [number, number]> = {
  e_st_john: [-64.68, 18.34],
  n_st_thomas: [-64.93, 18.38],
  s_st_john: [-64.74, 18.3],
  sw_st_thomas: [-64.98, 18.3],
  w_st_croix: [-64.9, 17.72],
  ne_st_croix: [-64.6, 17.78],
  s_st_croix: [-64.72, 17.67],
  n_st_croix: [-64.75, 17.79],
};

export default defineSource({
  id: "usvi-ocean-conditions",
  name: "US Virgin Islands coral heat stress & tides",
  repo: "cruciandataworks/usvi-ocean-conditions",
  category: "nature",
  theme: "weather",
  description:
    "Coral bleaching heat stress (degree heating weeks) around the US Virgin Islands, plus the latest water level at each NOAA tide gauge.",
  unit: "°C-weeks (coral) / m (tide gauges)",
  color: "#ff7b54",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "dashboard/data/summary.json"));
    if (!Array.isArray(d.gauges) || !Array.isArray(d.coral_latest)) throw new Error("summary.json changed shape");
    const out: (GeoFeature | undefined)[] = [];
    for (const c of d.coral_latest) {
      const xy = CORAL_PIXELS[c.id];
      if (!xy) continue;
      out.push(
        point(xy[0], xy[1], {
          title: `${c.name}: ${c.label}`,
          value: c.dhw,
          label: `${c.dhw} DHW · ${c.label}`,
          time: `${c.date}T12:00:00Z`,
          extra: { kind: "coral heat stress", ...pick(c, ["sst", "ssta", "dhw", "level", "island"]) },
        }),
      );
    }
    for (const g of d.gauges) {
      out.push(
        point(g.lon, g.lat, {
          title: `Tide gauge ${g.name}`,
          value: g.level,
          label: `${g.level} m (${g.residual >= 0 ? "+" : ""}${g.residual} m vs. tide)`,
          time: g.time,
          url: `https://tidesandcurrents.noaa.gov/stationhome.html?id=${g.id}`,
          extra: {
            kind: "tide gauge",
            ...pick(g, ["island", "predicted", "residual", "max_24h", "minor_flood", "water_temp"]),
          },
        }),
      );
    }
    return compact(out);
  },
});
