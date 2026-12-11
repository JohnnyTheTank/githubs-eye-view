import { gunzipSync } from "node:zlib";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "swiss-shared-rides",
  name: "Shared e-bike and scooter rides in Switzerland",
  repo: "guet19/shared-mobility-weather",
  category: "transport",
  theme: "transit",
  description:
    "Rides on shared e-bikes and scooters detected yesterday, counted per Swiss municipality (only operators whose vehicles can be followed).",
  unit: "rides in a day",
  color: "#35f0ff",
  license: "unspecified",
  async collect(ctx) {
    // The last complete day (UTC): one small gzip per ten-minute poll.
    const day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const files = await ctx.listDir(this.repo, "main", `data/raw/trips/${day}`);
    const areas = await ctx.json(ctx.raw(this.repo, "main", "data/reference/municipalities.geojson"));
    const rides = new Map<number, { n: number; meters: number }>();
    for (let i = 0; i < files.length; i += 12) {
      await Promise.all(
        files.slice(i, i + 12).map(async (f) => {
          const raw = await ctx.bytes(ctx.raw(this.repo, "main", f.path));
          const text = new TextDecoder().decode(gunzipSync(raw));
          for (const r of parseCsv(text, ",")) {
            const id = Number(r.start_bfs_nr);
            if (!id) continue;
            const m = rides.get(id) ?? { n: 0, meters: 0 };
            m.n += 1;
            m.meters += Number(r.distance_m) || 0;
            rides.set(id, m);
          }
        }),
      );
    }
    return compact(
      areas.features.map((f: any) => {
        const m = rides.get(f.properties.bfs_nr);
        if (!m) return undefined;
        const g = f.geometry;
        const ring = g.type === "Polygon" ? g.coordinates[0] : g.coordinates[0][0];
        const [lon, lat] = ringCentroid(ring);
        return point(Math.round(lon * 1e4) / 1e4, Math.round(lat * 1e4) / 1e4, {
          title: `${f.properties.name} (${f.properties.canton})`,
          value: m.n,
          label: `${m.n} ride${m.n === 1 ? "" : "s"}`,
          time: day,
          extra: { average_distance_m: Math.round(m.meters / m.n) },
        });
      }),
    );
  },
});
