import { compact, defineSource, point } from "../lib/define.ts";

/** Lower edge of the rain classes in the file, in mm per 5 hours; 10 mm and more counts as heavy. */
const HEAVY_MM = 10;
const AHEAD_HOURS = 24;
/** The GFS grid the polygons are drawn on, in degrees. */
const CELL = 0.25;
/** One dot per square of this many degrees. */
const BIN = 2;

/** Centres of the grid cells inside a polygon with holes (even-odd scanline). */
function cells(rings: number[][][]): [number, number][] {
  const lats = rings[0].map((p) => p[1]);
  const out: [number, number][] = [];
  for (let y = Math.ceil(Math.min(...lats) / CELL) * CELL; y <= Math.max(...lats); y += CELL) {
    const xs: number[] = [];
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [x1, y1] = ring[i - 1];
        const [x2, y2] = ring[i];
        if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i += 2) {
      for (let x = Math.ceil(xs[i - 1] / CELL) * CELL; x <= xs[i]; x += CELL) out.push([x, y]);
    }
  }
  return out;
}

export default defineSource({
  id: "heavy-rain-forecast",
  name: "Heavy rain forecast (next 24 hours)",
  repo: "adarshgis/weather_precipitation_app",
  category: "nature",
  theme: "weather",
  description:
    "A two-degree area where the GFS weather model forecasts at least 10 mm of rain within five hours in the next day.",
  unit: "mm in 5 hours (at least)",
  color: "#3d7bff",
  style: "heat",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "geojson/precipitation_timeseries.geojson"), {
      maxBytes: 150 * 1024 * 1024,
      timeoutMs: 180_000,
    });
    if (!Array.isArray(fc?.features)) throw new Error("precipitation_timeseries.geojson is not a FeatureCollection");
    const bins = new Map<string, { mm: number; time: string; x: number; y: number; n: number }>();
    let inWindow = 0;
    for (const f of fc.features) {
      const p = f.properties;
      const time = `${String(p.timestamp_utc).replace(" ", "T")}Z`;
      const hours = (Date.parse(time) - Date.now()) / 3_600_000;
      if (!(hours >= 0 && hours <= AHEAD_HOURS)) continue;
      inWindow++;
      if (p.min_mm < HEAVY_MM || f.geometry?.type !== "Polygon") continue;
      for (const [x, y] of cells(f.geometry.coordinates)) {
        const lon = ((((x + 180) % 360) + 360) % 360) - 180;
        const key = `${Math.floor(lon / BIN)},${Math.floor(y / BIN)}`;
        const bin = bins.get(key);
        // Keep the heaviest class of the area and centre the dot on the cells that have it.
        if (!bin || p.min_mm > bin.mm) bins.set(key, { mm: p.min_mm, time, x: lon, y, n: 1 });
        else if (p.min_mm === bin.mm) {
          bin.x += lon;
          bin.y += y;
          bin.n++;
        }
      }
    }
    // A forecast that no longer covers the coming day is stale.
    if (!inWindow) throw new Error("the forecast file has no time step in the next 24 hours");
    return compact(
      [...bins.values()]
        .sort((a, b) => b.mm - a.mm)
        .map((b) =>
          point(b.x / b.n, b.y / b.n, {
            title: "Heavy rain forecast",
            value: b.mm,
            label: `≥${b.mm} mm in 5 h`,
            time: b.time,
          }),
        ),
    );
  },
});
