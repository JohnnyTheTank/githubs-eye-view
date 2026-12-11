import { compact, defineSource, point } from "../lib/define.ts";

/** AIS ship type codes 36 (sailing) and 37 (pleasure craft) are private boats and are left out. */
const PRIVATE_TYPES = new Set([36, 37]);
const LIMIT = 3000;

export default defineSource({
  id: "taiwan-strait-ships",
  name: "Ships around Taiwan (AIS)",
  repo: "s0914712/taiwan-grayzone-monitor",
  category: "transport",
  theme: "ships",
  description: `Cargo ships, tankers, fishing and government vessels broadcasting AIS around Taiwan and off the Chinese coast in the latest snapshot (up to ${LIMIT}, ships under way first).`,
  unit: "knots",
  color: "#2fd8ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/ais_snapshot.json"));
    if (!Array.isArray(d.vessels)) throw new Error("ais_snapshot.json: no vessels array");
    // 102.3 knots is the AIS code for "speed not available"; above 50 knots is transmitter noise.
    const speed = (v: any) => (typeof v.speed === "number" && v.speed <= 50 ? v.speed : undefined);
    const vessels: any[] = d.vessels.filter((v: any) => !PRIVATE_TYPES.has(v.type));
    vessels.sort((a, b) => (speed(b) ?? -1) - (speed(a) ?? -1));
    const moving = vessels.filter((v) => (speed(v) ?? 0) > 0.5);
    const rest = vessels.filter((v) => (speed(v) ?? 0) <= 0.5);
    // Ships under way first; the moored rest is thinned evenly to fill up to the limit.
    const room = Math.max(0, LIMIT - moving.length);
    const step = Math.max(1, rest.length / Math.max(1, room));
    const picked = moving.slice(0, LIMIT);
    for (let i = 0; i < rest.length && picked.length < LIMIT; i += step) picked.push(rest[Math.floor(i)]);
    return compact(
      picked.map((v) => {
        const s = speed(v);
        const type = v.type_name && v.type_name !== "unknown" ? String(v.type_name) : undefined;
        return point(v.lon, v.lat, {
          title: `${String(v.name ?? "").trim() || `MMSI ${v.mmsi}`}${type ? ` (${type})` : ""}`,
          value: s,
          label: s !== undefined ? `${s} kn` : undefined,
          time: d.updated_at,
          extra: {
            mmsi: v.mmsi ?? null,
            type: type ?? null,
            destination: String(v.destination ?? "").trim() || null,
            heading: typeof v.heading === "number" && v.heading < 360 ? v.heading : null,
          },
        });
      }),
    );
  },
});
