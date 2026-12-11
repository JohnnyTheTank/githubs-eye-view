import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "highway-truck-counts",
  name: "Trucks on US highway cameras",
  repo: "Bfucil/freight-data",
  category: "transport",
  theme: "transit",
  description: "Trucks counted by object detection in the latest daylight frame of each US state DOT highway camera.",
  unit: "trucks in frame",
  color: "#f4d35e",
  license: "unspecified",
  async collect(ctx) {
    const cameras = await ctx.json<any[]>(ctx.raw(this.repo, "main", "config/cameras.json"));
    const byId = new Map(cameras.map((c) => [c.id, c]));
    // Newest daily count file: data/counts/YYYY/MM/YYYY-MM-DD.csv (this month, else last month).
    const now = new Date();
    let files: { path: string; name: string }[] = [];
    for (let back = 0; back < 2 && files.length === 0; back++) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
      const dir = `data/counts/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
      files = (await ctx.listDir(this.repo, "main", dir).catch(() => [])).filter((f) => f.name.endsWith(".csv"));
    }
    const newest = files.at(-1);
    if (!newest) throw new Error("no count files found");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", newest.path)));
    if (!rows.length || !("trucks" in rows[0])) throw new Error("unexpected counts CSV");
    // Keep the newest row per camera.
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const prev = latest.get(r.camera_id);
      if (!prev || r.ts_utc >= prev.ts_utc) latest.set(r.camera_id, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        const cam = byId.get(r.camera_id);
        if (!cam) return undefined;
        const trucks = num(r.trucks) ?? 0;
        return point(cam.lon, cam.lat, {
          title: cam.name,
          value: trucks,
          label: `${trucks} truck${trucks === 1 ? "" : "s"}`,
          time: r.ts_utc,
          url: cam.url || undefined,
          extra: {
            route: cam.route || null,
            state: cam.state,
            cars: num(r.cars) ?? null,
            buses: num(r.buses) ?? null,
            segment: cam.segment || null,
          },
        });
      }),
    );
  },
});
