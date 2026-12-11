import { compact, defineSource, point } from "../lib/define.ts";

/** NDBC realtime file types and what they measure. */
const KINDS: Record<string, string> = {
  txt: "weather",
  ocean: "sea water",
  spec: "waves",
  dart: "tsunami pressure sensor",
  drift: "drifting buoy",
  srad: "solar radiation",
  cwind: "continuous wind",
  rain: "rain",
  adcp: "currents",
};

export default defineSource({
  id: "ocean-buoys",
  name: "Ocean buoys and marine stations",
  repo: "gshaw/marine_data",
  category: "infrastructure",
  theme: "weather",
  description: "A buoy or coastal weather station that is currently reporting to the US National Data Buoy Center.",
  color: "#00f5d4",
  license: "MIT",
  async collect(ctx) {
    const [stations, active] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/weather_buoys.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/weather_buoys_active.json")),
    ]);
    if (!Array.isArray(stations) || !Array.isArray(active)) throw new Error("unexpected file format");
    const kinds = new Map<string, string[]>(active.map((a: any) => [a.id, a.kinds]));
    return compact(
      stations.map((s: any) => {
        const k = kinds.get(s.id);
        if (!k) return undefined;
        const measures = k.map((x) => KINDS[x]).filter(Boolean);
        return point(s.longitude, s.latitude, {
          title: s.name || `Station ${s.id}`,
          url: `https://www.ndbc.noaa.gov/station_page.php?station=${s.id}`,
          extra: {
            station: s.id,
            type: s.type ?? null,
            // NDBC lists private station owners too, so only the country is kept.
            country: s.ownerCountryCode ?? null,
            measures: measures.join(", ") || null,
          },
        });
      }),
    );
  },
});
