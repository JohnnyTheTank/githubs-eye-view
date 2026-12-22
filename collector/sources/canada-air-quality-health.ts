import { compact, defineSource, num, point } from "../lib/define.ts";

/** The official health risk classes of the index. */
const risk = (v: number) => (v < 3.5 ? "low" : v < 6.5 ? "moderate" : v < 10.5 ? "high" : "very high");

export default defineSource({
  id: "canada-air-quality-health",
  name: "Air Quality Health Index in Canada",
  repo: "DKevinM/CAN_AQHI",
  category: "nature",
  theme: "environment",
  description:
    "A Canadian community with its latest hourly Air Quality Health Index, from 1 (low health risk) to over 10 (very high).",
  unit: "index",
  color: "#7ee0a8",
  license: "Data source: Environment and Climate Change Canada (MSC GeoMet); repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/aqhi_observations.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("aqhi_observations.geojson: no features");
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
    // Three days of hourly values: keep the latest of each community ("AQ_OBS-JCVCJ-20261222210000").
    const latest = new Map<string, any>();
    for (const f of fc.features) {
      const p = f.properties ?? {};
      const id = String(p.id).split("-")[1];
      if (!id || num(p.aqhi) === undefined || !(p.observed >= since)) continue;
      const have = latest.get(id);
      if (!have || p.observed > have.properties.observed) latest.set(id, f);
    }
    return compact(
      [...latest].map(([id, f]) => {
        const p = f.properties;
        const v = Math.round(p.aqhi * 10) / 10;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.name,
          value: v,
          label: `${v} (${risk(v)} risk)`,
          time: p.observed,
          url: "https://weather.gc.ca/airquality/pages/index_e.html",
          key: id,
          extra: { province: p.province || null },
        });
      }),
    );
  },
});
