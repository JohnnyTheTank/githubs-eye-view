import { compact, defineSource, type GeoFeature } from "../lib/define.ts";

/** DATEX II road condition codes. */
const CONDITIONS: Record<string, string> = {
  snowOnTheRoad: "snow on the road",
  icyPatches: "icy patches",
  ice: "ice",
  blackIce: "black ice",
  freezingRain: "freezing rain",
  looseSnow: "loose snow",
  packedSnow: "packed snow",
  slushOnRoad: "slush",
  mudOnRoad: "mud",
  looseChippings: "loose chippings",
  surfaceWater: "surface water",
  wetRoad: "wet road",
};

export default defineSource({
  id: "latvia-road-conditions",
  name: "Latvia bad road conditions",
  repo: "astracirule/latvijas-autobusi",
  category: "transport",
  theme: "transit",
  description:
    "A road section in Latvia that road maintenance crews currently report as snowy, icy or otherwise in poor condition.",
  color: "#b8c9ff",
  style: "line",
  // The data is the Latvian National Access Point's DATEX II set, published under CC0 (stated in the file).
  license: "CC0-1.0",
  async collect(ctx) {
    // A branch holding only the latest files, rewritten about every 15 minutes.
    const d = await ctx.json(ctx.raw(this.repo, "road-data", "road.json"));
    if (!Array.isArray(d.items)) throw new Error("road.json: no items");
    if (!(Date.now() - Date.parse(d.updated) < 86_400_000)) throw new Error(`stale: ${d.updated}`);
    return compact<GeoFeature>(
      d.items.map((i: any) => {
        // `p` is a flat list of latitude, longitude pairs in units of 0.00001 degrees.
        const line: [number, number][] = [];
        for (let k = 0; k + 1 < (i.p?.length ?? 0); k += 2) line.push([i.p[k + 1] / 1e5, i.p[k] / 1e5]);
        if (line.length < 2 || line.some(([x, y]) => !(x > 20 && x < 29 && y > 55 && y < 59))) return undefined;
        if (i.t1 && Date.parse(i.t1) < Date.now()) return undefined;
        const what = (i.c ?? []).map((c: string) => CONDITIONS[c] ?? c).join(", ") || "poor conditions";
        return {
          type: "Feature",
          geometry: { type: "LineString", coordinates: line },
          properties: {
            title: `Road section: ${what}`,
            label: what,
            time: i.t0 ?? d.updated,
            url: "https://www.transportdata.gov.lv/lv/card/18e8ab75-4cff-432d-b5cb-f4430b68f49e",
            extra: { note: i.note || null },
          },
        };
      }),
    );
  },
});
