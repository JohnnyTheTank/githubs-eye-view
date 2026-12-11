import { compact, defineSource, point } from "../lib/define.ts";

/** Every third grid cell (0.6°) keeps the flow readable. */
const STEP = 3;
const HEADINGS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

export default defineSource({
  id: "taiwan-ocean-currents",
  name: "Ocean currents around Taiwan",
  repo: "s0914712/seacurrent",
  category: "nature",
  theme: "weather",
  description: "Forecast speed and direction of the surface current at one spot in the seas around Taiwan.",
  unit: "m/s",
  style: "heat",
  color: "#3ec1d3",
  license: "unspecified",
  async collect(ctx) {
    const file = (name: string) => ctx.raw(this.repo, "main", `scheduled_results/${name}`);
    const [[u, v], manifest] = await Promise.all([
      ctx.json(file("current_velocity.json")),
      ctx.json(file("manifest.json")),
    ]);
    const h = u?.header;
    if (!h?.nx || !h.ny || u.data?.length !== h.nx * h.ny || v?.data?.length !== u.data.length) {
      throw new Error("current_velocity.json: unexpected grid");
    }
    const start = Date.parse(`${String(manifest.data_start_time).replace(" ", "T")}+08:00`);
    if (!(Date.now() - start < 14 * 86_400_000)) throw new Error("current forecast is stale");
    const time = new Date(start).toISOString();
    const out = [];
    // The grid runs row by row from the north-west corner (la1 is the northern edge).
    for (let row = 0; row < h.ny; row += STEP) {
      for (let col = 0; col < h.nx; col += STEP) {
        const east = u.data[row * h.nx + col];
        const north = v.data[row * h.nx + col];
        // Land and cells outside the model are zero.
        if (!east && !north) continue;
        const speed = Math.round(Math.hypot(east, north) * 100) / 100;
        const bearing = ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
        const heading = HEADINGS[Math.round(bearing / 45) % 8];
        out.push(
          point(h.lo1 + col * h.dx, h.la1 - row * h.dy, {
            title: "Surface current",
            value: speed,
            label: `${speed.toFixed(2)} m/s towards ${heading}`,
            time,
            extra: { direction_degrees: Math.round(bearing) },
          }),
        );
      }
    }
    return compact(out);
  },
});
