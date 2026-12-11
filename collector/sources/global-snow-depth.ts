import { compact, defineSource, num, point } from "../lib/define.ts";

/** The repo's live map is published with GitHub Pages; it embeds the latest reading of every station. */
const MAP_URL = "https://egagli.github.io/global_snow_networks/";
/** SNOTEL is already on the map (snotel-swe-percentile). */
const SKIP_NETWORKS = new Set(["SNTL"]);
/** Deeper readings are sensor faults. */
const MAX_DEPTH_CM = 500;
const MAX_AGE_DAYS = 7;

export default defineSource({
  id: "global-snow-depth",
  name: "Snow depth at mountain and weather stations",
  repo: "egagli/global_snow_networks",
  category: "nature",
  theme: "weather",
  description:
    "A snow station with snow on the ground, in the Alps, Scandinavia, Canada, the western US and Chile, with the latest depth.",
  unit: "cm of snow",
  color: "#cfe9ff",
  license: "unspecified",
  async collect(ctx) {
    // The page carries a whole season of daily values, so it grows towards spring.
    const html = await ctx.text(MAP_URL, { maxBytes: 200 * 1024 * 1024, timeoutMs: 180_000 });
    const line = html.split("\n").find((l) => l.startsWith("const SD = "));
    if (!line) throw new Error("station data (const SD) not found in the live map");
    const stations = JSON.parse(line.slice("const SD = ".length).replace(/;\s*$/, "")) as Record<string, any>;
    const oldest = new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      Object.values(stations).map((s) => {
        const depth = num(s.snwd);
        if (SKIP_NETWORKS.has(s.net) || depth === undefined || depth < 1 || depth > MAX_DEPTH_CM) return undefined;
        if (!s.snwd_d || s.snwd_d < oldest) return undefined;
        const cm = Math.round(depth * 10) / 10;
        const water = s.wteq_d && s.wteq_d >= oldest ? num(s.wteq) : undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: cm,
          label: `${cm} cm`,
          time: `${s.snwd_d}T00:00:00Z`,
          url: s.url || undefined,
          extra: {
            elevation_m: num(s.elev_m) === undefined ? null : Math.round(Number(s.elev_m)),
            region: s.st || null,
            operator: s.op || null,
            snow_water_cm: water === undefined ? null : Math.round(water * 10) / 10,
          },
        });
      }),
    );
  },
});
