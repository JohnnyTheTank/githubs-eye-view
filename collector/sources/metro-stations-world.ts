import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

const SYSTEMS: Record<string, string> = {
  bart: "BART (San Francisco Bay)",
  "beijing-subway": "Beijing Subway",
  cta: "Chicago L",
  "mta-maryland": "MTA Maryland (Baltimore)",
  "nyc-subway": "New York City Subway",
  "rtd-denver": "RTD Rail (Denver)",
  "sound-transit": "Sound Transit (Seattle)",
  "stuttgart-light-rail": "Stuttgart Stadtbahn",
  "tokyo-metro": "Tokyo Metro",
  "victoria-transit": "Metro Trains Melbourne",
  wmata: "Washington Metro",
};

/** Networks inside a system that are not metro or light rail: Melbourne's tram stops and regional trains. */
const LEFT_OUT: Record<string, string[]> = { "victoria-transit": ["trams", "vline"] };

/**
 * Corrections for Tokyo. The catalogue lacks Toranomon Hills, so every Hibiya Line station after it has the position of
 * the one before. The right one is in the next entry (checked against OpenStreetMap, December 2026).
 */
const POSITIONS: Record<string, [number, number]> = {
  hibiya: [139.7606, 35.6743],
  "higashi-ginza": [139.7676, 35.6691],
  tsukiji: [139.7725, 35.6679],
  hatchobori: [139.7773, 35.6754],
  kayabacho: [139.7796, 35.6791],
  ningyocho: [139.7823, 35.6863],
  kodemmacho: [139.7788, 35.6904],
  akihabara: [139.7755, 35.698],
  "naka-okachimachi": [139.7762, 35.7067],
  iriya: [139.7845, 35.7206],
  minowa: [139.7912, 35.7293],
  "minami-senju": [139.7988, 35.7323],
  "kita-senju": [139.8044, 35.7492],
};

/** Four Namboku Line stations have the English names of Mita Line stations; position and Japanese name are right. */
const NAMES: Record<string, string> = {
  "nishi-sugamo": "Nishigahara",
  "shin-itabashi": "Oji",
  itabashikuyakushomae: "Oji-kamiya",
  "shimura-sakaue": "Shimo",
};

export default defineSource({
  id: "metro-stations-world",
  name: `Metro stations in ${Object.keys(SYSTEMS).length} networks`,
  repo: "imjustafox/publictransit-systems",
  category: "transport",
  theme: "transit",
  description: `A station of one of ${Object.keys(SYSTEMS).length} metro, light-rail and suburban networks in North America, East Asia, Stuttgart and Melbourne. About 60 Beijing stations are missing because the catalogue has no position for them.`,
  unit: "lines served",
  color: "#b99bff",
  license: "MIT",
  async collect(ctx) {
    const results = await Promise.allSettled(
      Object.entries(SYSTEMS).map(async ([id, system]) => {
        const [d, l] = await Promise.all(
          ["stations", "lines"].map((f) => ctx.json(ctx.raw(this.repo, "main", `data/systems/${id}/${f}.json`))),
        );
        if (!Array.isArray(d.stations) || !Array.isArray(l.lines)) throw new Error(`${id} changed shape`);
        // Lines that are being built or do not run, and those of networks that are left out. A line that a station
        // names but the list does not have counts as running.
        const skipped = new Set(
          l.lines
            .filter((x: any) => (x.status && x.status !== "active") || LEFT_OUT[id]?.includes(x.network))
            .map((x: any) => x.id),
        );
        const seen = new Set<string>();
        return d.stations.map((s: any): GeoFeature | undefined => {
          if (s.status && s.status !== "active") return undefined;
          const lines: string[] = (s.lines ?? []).filter((x: string) => !skipped.has(x));
          if (lines.length === 0 && s.lines?.length) return undefined;
          const n = lines.length;
          const tokyo = id === "tokyo-metro";
          const name = (tokyo && NAMES[s.id]) || s.name;
          const [lon, lat] = (tokyo && POSITIONS[s.id]) || [s.coordinates?.lng, s.coordinates?.lat];
          const feature = point(lon, lat, {
            title: `${name} (${system})`,
            value: n || undefined,
            label: n ? `${n} line${n === 1 ? "" : "s"}` : undefined,
            key: `${id}/${s.id}`,
            extra: { system, lines: lines.join(", ") || null },
          });
          // Tokyo lists an interchange once per line. In New York, stations of one name are different places.
          if (!feature || !tokyo) return feature;
          if (seen.has(name)) return undefined;
          seen.add(name);
          return feature;
        });
      }),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    if (ok.length === 0) throw new Error("no station file could be loaded");
    return compact(ok.flatMap((r) => (r as PromiseFulfilledResult<(GeoFeature | undefined)[]>).value));
  },
});
