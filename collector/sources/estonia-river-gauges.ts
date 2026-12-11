import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "estonia-river-gauges",
  name: "River levels (Estonia)",
  repo: "riinar-cloud/hydromeetriajaamad",
  category: "nature",
  theme: "weather",
  description:
    "A hydrometric station of the Estonian Environment Agency with the current water level and how the river's flow compares with the same date in past years.",
  unit: "cm above gauge zero",
  color: "#3fe0c5",
  // Stated in the README: the data belongs to the Environment Agency, licence CC BY 4.0.
  license: "CC-BY-4.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/data/stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("stations.json: no stations");
    if (!(Date.now() - Date.parse(d.updated) < 3 * 86_400_000)) throw new Error(`stale: ${d.updated}`);
    return compact(
      d.stations.map((s: any) => {
        const level = num(s.level_cm);
        const time = s.measured?.level?.time;
        if (level === undefined || !(Date.now() - Date.parse(time) < 3 * 86_400_000)) return undefined;
        return point(s.lon, s.lat, {
          title: `${s.river} at ${s.name}`,
          value: level,
          label: `${level} cm`,
          time,
          url: "https://www.ilmateenistus.ee/meist/vaatlusvork/",
          extra: {
            county: s.county ?? null,
            flow_m3s: num(s.q) ?? null,
            usual_flow_for_date_m3s: num(s.median_now) ?? null,
            flow_percentile_for_date: num(s.percentile) ?? null,
            change_24h_cm: num(s.level_delta_24h) ?? null,
            water_temperature_c: num(s.water_temp) ?? null,
          },
        });
      }),
    );
  },
});
