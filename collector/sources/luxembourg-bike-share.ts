import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "luxembourg-bike-share",
  name: "Vel'OH! bikes in Luxembourg",
  repo: "achillin/veloh-data",
  category: "transport",
  theme: "transit",
  description: "Bikes available right now at each Vel'OH! bike-share station in Luxembourg City.",
  unit: "bikes available",
  color: "#00e5a0",
  license: "unspecified",
  async collect(ctx) {
    const [st, recent] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/stations.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/recent.json")),
    ]);
    const snap = recent.snapshots?.at(-1);
    if (!snap?.s || !st.stations) throw new Error("veloh: unexpected format");
    return compact(
      Object.entries<[number, number]>(snap.s).map(([id, [bikes, docks]]) => {
        const s = st.stations[id];
        if (!s) return undefined;
        return point(s.lon, s.lat, {
          title: String(s.name).replace(/^#?\d+\s*-\s*/, ""),
          value: bikes,
          label: `${bikes} bike${bikes === 1 ? "" : "s"}`,
          time: snap.t,
          extra: { docks_free: docks, capacity: s.capacity ?? null },
        });
      }),
    );
  },
});
