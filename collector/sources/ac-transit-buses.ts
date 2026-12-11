import { gunzipSync } from "node:zlib";
import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "ac-transit-buses",
  name: "East Bay buses (AC Transit)",
  repo: "raraspradnya/actransit-reliability",
  category: "transport",
  theme: "transit",
  description: "Every AC Transit bus around Oakland and Berkeley in the latest snapshot of the live feed.",
  unit: "km/h",
  color: "#3ddc97",
  license: "unspecified",
  async collect(ctx) {
    // data/raw/<UTC date>/<HHMMSS>_act_vehicles.csv.gz, one every five minutes.
    let newest: string | undefined;
    for (let back = 0; back < 3 && !newest; back++) {
      const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
      const files = await ctx.listDir(this.repo, "main", `data/raw/${day}`).catch(() => []);
      newest = files.filter((f) => f.name.endsWith("_act_vehicles.csv.gz")).at(-1)?.path;
    }
    if (!newest) throw new Error("no recent vehicle snapshot");
    const raw = await ctx.bytes(ctx.raw(this.repo, "main", newest));
    const rows = parseCsv(new TextDecoder().decode(gunzipSync(raw)), ",");
    return compact(
      rows.map((r) => {
        const speed = num(r.speed);
        const kmh = speed !== undefined ? Math.round(speed * 3.6) : undefined;
        const ts = num(r.timestamp);
        return point(r.lon, r.lat, {
          title: r.route_id ? `AC Transit line ${r.route_id}` : `AC Transit bus ${r.vehicle_id}`,
          value: kmh,
          label: kmh !== undefined ? `${kmh} km/h` : undefined,
          time: ts ? new Date(ts * 1000).toISOString() : undefined,
          extra: { bus: r.vehicle_id, heading: num(r.bearing) ?? null },
        });
      }),
    );
  },
});
