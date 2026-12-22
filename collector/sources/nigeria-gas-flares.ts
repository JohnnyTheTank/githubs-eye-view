import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nigeria-gas-flares",
  name: "Gas flares burning in Nigeria",
  repo: "Menashi-Admin/kaliabe-flare-ledger",
  category: "infrastructure",
  theme: "energy",
  description: "An oil or gas site in Nigeria where satellites saw a flare burning in the past 30 nights.",
  unit: "nights seen burning out of 30",
  color: "#ff9a1f",
  license:
    "NASA FIRMS (VIIRS active fire, free use with acknowledgement) and World Bank GFMR flare locations (free with attribution); repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const [live, list] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "web/public/data/live/live_thermal.json")),
      ctx.json<any[]>(ctx.raw(this.repo, "main", "data/gfmr_nigeria_sites_seed.json")),
    ]);
    if (!live?.sites || !Array.isArray(list)) throw new Error("flare ledger: unexpected format");
    const site = new Map(list.map((s) => [s.site_id, s]));
    return compact(
      Object.entries<any>(live.sites).map(([id, v]) => {
        const s = site.get(id);
        const nights = num(v.live_nights_detected);
        if (!s) return undefined;
        return point(s.lon, s.lat, {
          title: s.field_name ? `${s.field_name} flare` : "Gas flare",
          value: nights,
          label: nights ? `seen on ${nights} of the past 30 nights` : "seen by day only",
          time: v.live_last_seen,
          key: id,
          extra: {
            operator: s.operator || null,
            location: s.location ? String(s.location).toLowerCase() : null,
            burning_in_past_24h: Boolean(v.live_detected_24h),
            heat_mw: num(v.live_mean_frp_MW) ?? null,
          },
        });
      }),
    );
  },
});
