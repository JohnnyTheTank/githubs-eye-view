import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "dublin-bike-share",
  name: "Dublin bikes",
  repo: "BadrWaqas/dublin-bikes-analysis",
  category: "transport",
  theme: "transit",
  description: "Bikes available at each Dublin bikes station in the latest published snapshot.",
  unit: "bikes available",
  color: "#9dff4d",
  license: "unspecified",
  async collect(ctx) {
    const files = await ctx.listDir(this.repo, "master", "data/published/daily");
    const newest = files.filter((f) => f.name.endsWith(".csv")).at(-1);
    if (!newest) throw new Error("no daily CSV");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", newest.path)), ",");
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const old = latest.get(r.station_id);
      if (!old || r.query_time > old.query_time) latest.set(r.station_id, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const bikes = num(r.num_bikes_available);
        return point(r.lon, r.lat, {
          title: r.name,
          value: bikes,
          label: bikes !== undefined ? `${bikes} bike${bikes === 1 ? "" : "s"}` : undefined,
          time: new Date(r.query_time).toISOString(),
          extra: { docks_free: num(r.num_docks_available) ?? null, capacity: num(r.capacity) ?? null },
        });
      }),
    );
  },
});
