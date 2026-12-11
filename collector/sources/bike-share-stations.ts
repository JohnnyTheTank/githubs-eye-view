import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

/**
 * A spread of cities across continents. Each city lives on its own branch `city/<slug>`;
 * the file is data/stations/<slug>/<system>.geojson (a GBFS station snapshot, refreshed every few minutes).
 */
const CITIES: [slug: string, system: string, name: string][] = [
  ["vienna", "nextbike", "Vienna"],
  ["paris", "smovengo", "Paris"],
  ["london", "santander-cycles", "London"],
  ["berlin", "nextbike", "Berlin"],
  ["warsaw", "veturilo-3-0", "Warsaw"],
  ["milan", "bikemi", "Milan"],
  ["barcelona", "bicing", "Barcelona"],
  ["oslo", "oslo-bysykkel", "Oslo"],
  ["helsinki", "city-bikes-helsinki", "Helsinki"],
  ["new-york-city", "citibike", "New York"],
  ["washington-d-c", "capital-bikeshare", "Washington, D.C."],
  ["montreal", "bixi", "Montréal"],
  ["vancouver", "mobi-bike-share", "Vancouver"],
  ["chicago", "divvy", "Chicago"],
  ["honolulu", "biki", "Honolulu"],
  ["mexico-city", "ecobici", "Mexico City"],
  ["guadalajara", "mibici", "Guadalajara"],
  ["bogota", "tembici", "Bogotá"],
  ["sampa", "bike-itau", "São Paulo"],
  ["rio-de-janeiro", "bike-itau", "Rio de Janeiro"],
  ["buenos-aires", "ecobici", "Buenos Aires"],
  ["santiago", "bike-itau--santiago", "Santiago"],
  ["dubai", "careem-bike", "Dubai"],
  ["tokyo", "docomo-bike-sharing", "Tokyo"],
  ["taipei", "youbike-2-0", "Taipei"],
];

/** Stations kept per city so that all cities fit under the feature cap. */
const PER_CITY = 300;
/** Stations not reported for this long are dropped (some feeds freeze). */
const MAX_AGE_MS = 3 * 86_400_000;

interface Station {
  name: string;
  bikes?: number;
  docks?: number;
  capacity?: number;
  time?: string;
}

/** Normalises the schemas found in the archive: GBFS 2 and 3, CityBikes and Taiwan's YouBike. */
function normalise(p: any): Station {
  const name = Array.isArray(p.name)
    ? (p.name.find((n: any) => n.language === "en") ?? p.name[0])?.text
    : (p.name ?? p.name_en ?? p.name_tw);
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  let time: string | undefined;
  if (typeof p.last_reported === "number") time = new Date(p.last_reported * 1000).toISOString();
  else if (typeof p.last_reported === "string") time = new Date(p.last_reported).toISOString();
  else if (typeof p.timestamp === "string")
    time = new Date(p.timestamp.replace(/Z$/, "").replace(/\+00:00$/, "Z")).toISOString();
  else if (typeof p.updated_at === "string") time = new Date(`${p.updated_at.replace(" ", "T")}+08:00`).toISOString();
  return {
    name: String(name ?? "Station"),
    bikes: n(p.num_bikes_available) ?? n(p.num_vehicles_available) ?? n(p.free_bikes) ?? n(p.available_spaces),
    docks: n(p.num_docks_available) ?? n(p.empty_slots) ?? n(p.empty_spaces),
    capacity: n(p.capacity) ?? n(p.extra?.slots) ?? n(p.parking_spaces),
    time,
  };
}

export default defineSource({
  id: "bike-share-stations",
  name: "Bike-share stations",
  repo: "MaxHalford/bike-sharing-history",
  category: "transport",
  theme: "transit",
  description: `Bikes available right now at bike-share docks in ${CITIES.length} cities around the world (up to ${PER_CITY} stations per city).`,
  unit: "bikes available",
  color: "#7cff6b",
  license: "unspecified",
  async collect(ctx) {
    const results = await Promise.allSettled(
      CITIES.map(async ([slug, system, city]) => {
        const fc = await ctx.json(ctx.raw(this.repo, `city/${slug}`, `data/stations/${slug}/${system}.geojson`));
        const now = Date.now();
        const feats: any[] = (fc.features ?? []).filter((f: any) => {
          if (f.geometry?.type !== "Point" || f.properties?.is_installed === false) return false;
          const t = normalise(f.properties).time;
          return !t || Number.isNaN(Date.parse(t)) || now - Date.parse(t) < MAX_AGE_MS;
        });
        // Even spread over the list instead of the first N, so big systems still cover the whole city.
        const step = Math.max(1, feats.length / PER_CITY);
        const picked: (GeoFeature | undefined)[] = [];
        for (let i = 0; i < feats.length && picked.length < PER_CITY; i += step) {
          const f = feats[Math.floor(i)];
          const st = normalise(f.properties);
          picked.push(
            point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
              title: `${st.name} (${city})`,
              value: st.bikes,
              label: st.bikes !== undefined ? `${st.bikes} bike${st.bikes === 1 ? "" : "s"}` : undefined,
              time: st.time,
              extra: { city, system, docks_free: st.docks ?? null, capacity: st.capacity ?? null },
            }),
          );
        }
        return picked;
      }),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    if (ok.length === 0) throw new Error("no city file could be loaded");
    for (const [i, r] of results.entries()) {
      if (r.status === "rejected") console.warn(`  bike-share-stations: ${CITIES[i][0]} failed: ${r.reason}`);
    }
    return compact(ok.flatMap((r) => (r as PromiseFulfilledResult<(GeoFeature | undefined)[]>).value));
  },
});
