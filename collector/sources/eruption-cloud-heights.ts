import { compact, defineSource, num, point } from "../lib/define.ts";

/** The author's rank of how far a solved height can be trusted. X and N were not solved. */
const RANKS: Record<string, string> = {
  A: "validly analysed",
  B: "partly analysed",
  C: "for reference only",
};

export default defineSource({
  id: "eruption-cloud-heights",
  name: "Heights of eruption clouds",
  repo: "geoign/volcanic-plume-4d",
  category: "nature",
  theme: "hazards",
  description:
    "A volcanic eruption since 2018 whose cloud height was worked out from two weather satellites. Fumihiko Ikegami, VolcanicPlume4D, CC BY 4.0; a research record, not for aviation or hazard decisions.",
  unit: "km above sea level",
  color: "#ff8f6b",
  license:
    "CC BY 4.0, Ikegami, F. (2026), VolcanicPlume4D, derived from data of JMA, NOAA, KMA and EUMETSAT; eruption dates and VEI: Global Volcanism Program, Smithsonian Institution; code MIT",
  cadence: "static",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "db/index.json"));
    if (!Array.isArray(d.entries)) throw new Error("index.json: no entries");
    return compact(
      d.entries.map((e: any) => {
        if (!RANKS[e.rank] || e.not_eruption) return undefined;
        // `not_fixed`: the author could not pin the height down, so none is shown.
        const km = e.not_fixed ? undefined : num(e.ref?.h_p90);
        // Longitudes run from 0 to 360 here.
        return point(e.lon > 180 ? e.lon - 360 : e.lon, e.lat, {
          title: e.title_en,
          value: km,
          label: km === undefined ? "height not determined" : `cloud top about ${km.toFixed(1)} km`,
          time: e.date,
          url: `https://geoign.github.io/volcanic-plume-4d/event.html?id=${encodeURIComponent(e.id)}`,
          key: e.id,
          extra: {
            reported_height_km: e.reported_km || null,
            explosivity_index_vei: num(e.vei) ?? null,
            quality: RANKS[e.rank],
            satellites: Array.isArray(e.satellites) ? e.satellites.join(", ") : null,
          },
        });
      }),
    );
  },
});
