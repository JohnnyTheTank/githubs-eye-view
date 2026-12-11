import { compact, defineSource, point } from "../lib/define.ts";

const MIN_PROBABILITY = 5;
/** The NOAA grid is 1°; neighbouring points are merged to keep the layer light. */
const LON_STEP = 4;
const LAT_STEP = 2;

export default defineSource({
  id: "aurora-forecast",
  name: "Aurora right now",
  repo: "GefeiSHEN/NOAA-Aurora-Archive",
  category: "nature",
  theme: "space",
  description:
    "The chance of seeing northern or southern lights overhead, from NOAA's latest short-term OVATION forecast.",
  unit: "% chance",
  style: "heat",
  color: "#39ff88",
  license: "unspecified",
  async collect(ctx) {
    let path: string | undefined;
    for (let back = 0; back < 10 && !path; back++) {
      const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "/");
      try {
        const meta = await ctx.json(ctx.raw(this.repo, "main", `OVATION/${day}/metadata.json`));
        path = meta.snapshots?.at(-1)?.path;
      } catch (e) {
        if (!(e instanceof Error && e.message.startsWith("HTTP 404"))) throw e;
      }
    }
    if (!path) throw new Error("no OVATION snapshot in the past 10 days");
    const d = await ctx.json(ctx.raw(this.repo, "main", path));
    // [longitude 0…359, latitude −90…90, probability %]
    if (!Array.isArray(d.coordinates)) throw new Error("OVATION file: no coordinates");
    const cells = new Map<string, { lon: number; lat: number; max: number }>();
    for (const [lon, lat, p] of d.coordinates as [number, number, number][]) {
      if (p < MIN_PROBABILITY) continue;
      const x = Math.floor(((lon + 180) % 360) / LON_STEP) * LON_STEP - 180 + LON_STEP / 2;
      const y = Math.max(-89, Math.min(89, Math.floor(lat / LAT_STEP) * LAT_STEP + LAT_STEP / 2));
      const key = `${x},${y}`;
      const cell = cells.get(key) ?? { lon: x, lat: y, max: 0 };
      cell.max = Math.max(cell.max, p);
      cells.set(key, cell);
    }
    return compact(
      [...cells.values()].map((c) =>
        point(c.lon, c.lat, {
          title: `Aurora near ${Math.abs(c.lat)}° ${c.lat >= 0 ? "N" : "S"}`,
          value: c.max,
          label: `${c.max}% chance`,
          time: d["Forecast Time"],
        }),
      ),
    );
  },
});
