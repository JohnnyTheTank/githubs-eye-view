import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "puget-sound-water-levels",
  name: "Water levels in Puget Sound",
  repo: "bdgroves/puget-tides",
  category: "nature",
  theme: "weather",
  description:
    "A NOAA gauge around Puget Sound with the observed water level and how far it is above or below the tide.",
  unit: "ft water level",
  color: "#22d3ee",
  license: "unspecified",
  async collect(ctx) {
    const [now, stations] = await Promise.all(
      ["now.csv", "stations.csv"].map(async (f) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", f)), ",")),
    );
    const byId = new Map(stations.map((s) => [s.id, s]));
    const cutoff = Date.now() - 3 * 86_400_000;
    return compact(
      now.map((r) => {
        const s = byId.get(r.station);
        const level = num(r.level_ft);
        if (!s || level === undefined || !(Date.parse(r.latest_utc) >= cutoff)) return undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: level,
          label: `${level} ft`,
          time: r.latest_utc,
          key: r.station,
          extra: { storm_surge_ft: num(r.surge_ft) ?? null },
        });
      }),
    );
  },
});
