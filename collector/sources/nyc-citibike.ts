import { compact, defineSource, num, point } from "../lib/define.ts";

// Tuple layout from site/data/stations.json:
// [id, name, dLat (1e-5 deg), dLon (1e-5 deg), classicBikes, ebikes, freeDocks, renting]
type StationRow = [number | string, string, number, number, number, number, number, number];

interface CitiBikePayload {
  generatedAt?: string;
  lat0?: number;
  lon0?: number;
  stations?: StationRow[];
}

export default defineSource({
  id: "nyc-citibike",
  name: "Citi Bike stations (New York)",
  repo: "cascadiacollections/citibike",
  category: "transport",
  theme: "transit",
  description: "A Citi Bike docking station in New York City with how many classic and electric bikes are available.",
  color: "#9be15d",
  unit: "bikes",
  license: "Citi Bike GBFS public feed; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<CitiBikePayload>(ctx.raw(this.repo, "main", "site/data/stations.json"));
    if (!Array.isArray(data.stations) || data.lat0 === undefined || data.lon0 === undefined) {
      throw new Error("Expected stations, lat0 and lon0 in site/data/stations.json");
    }
    const { lat0, lon0, generatedAt } = data;
    return compact(
      data.stations.map(([id, name, dLat, dLon, classic, ebikes, docks, renting]) => {
        if (renting === 0) return undefined;
        const lat = (lat0 + dLat) / 1e5;
        const lon = (lon0 + dLon) / 1e5;
        const total = (num(classic) ?? 0) + (num(ebikes) ?? 0);
        return point(lon, lat, {
          title: name || `Station ${id}`,
          value: total,
          label: `${total} bikes (${ebikes} e-bikes, ${docks} docks)`,
          time: generatedAt,
          key: String(id),
          extra: {
            classic_bikes: classic,
            ebikes,
            free_docks: docks,
          },
        });
      }),
    );
  },
});
