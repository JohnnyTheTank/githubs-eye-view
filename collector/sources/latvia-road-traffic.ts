import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "latvia-road-traffic",
  name: "Latvia highway traffic",
  repo: "astracirule/latvijas-autobusi",
  category: "transport",
  theme: "transit",
  description:
    "A traffic counter on a Latvian state road with the vehicles passing per minute and their average speed in the last five minutes.",
  unit: "vehicles per minute",
  color: "#7cffb2",
  // Latvian National Access Point data, published under CC0 (stated in the file).
  license: "CC0-1.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "road-data", "traffic.json"));
    if (!Array.isArray(d.items)) throw new Error("traffic.json: no items");
    if (!(Date.now() - Date.parse(d.measured) < 86_400_000)) throw new Error(`stale: ${d.measured}`);
    return compact(
      d.items.map((i: any) => {
        const volume = num(i.q);
        if (volume === undefined) return undefined;
        const speed = num(i.v);
        return point(i.lo, i.la, {
          title: i.slow ? "Traffic counter (slow traffic)" : "Traffic counter",
          value: volume,
          label: speed === undefined ? `${volume} veh/min` : `${volume} veh/min at ${speed} km/h`,
          time: i.t,
          url: "https://www.transportdata.gov.lv/",
          extra: { speed_kmh: speed ?? null, usual_speed_last_hour_kmh: num(i.vh) ?? null, slow: Boolean(i.slow) },
        });
      }),
    );
  },
});
