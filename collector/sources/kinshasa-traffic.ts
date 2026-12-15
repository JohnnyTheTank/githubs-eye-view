import { compact, defineSource, type GeoFeature, num } from "../lib/define.ts";

interface ArteryFeature {
  type: "Feature";
  geometry?:
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "MultiLineString"; coordinates: [number, number][][] };
  properties?: {
    id?: string;
    name?: string;
    zones_en?: string;
    zones_fr?: string;
  };
}

interface LiveArtery {
  ratio?: number;
  level?: string;
  mins?: number;
  staticMins?: number;
}

interface KinshasaBoard {
  generated?: string;
  arteries?: { features?: ArteryFeature[] };
  live?: { checkedAt?: string; arteries?: Record<string, LiveArtery> };
}

export default defineSource({
  id: "kinshasa-traffic",
  name: "Live road traffic in Kinshasa",
  repo: "patpoundy2k/kinshasa-traffic-board",
  category: "transport",
  theme: "transit",
  style: "line",
  description: "A major road artery in Kinshasa, DR Congo with its latest live travel time and congestion level.",
  color: "#ff8c42",
  unit: "congestion ratio",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const board = await ctx.json<KinshasaBoard>(ctx.raw(this.repo, "main", "data/board.json"));
    const features = board.arteries?.features;
    if (!Array.isArray(features)) throw new Error("Expected arteries.features in data/board.json");
    const liveMap = board.live?.arteries ?? {};
    const time = board.live?.checkedAt ?? (board.generated ? `${board.generated}T00:00:00Z` : undefined);
    const out: (GeoFeature | undefined)[] = features.map((f) => {
      if (
        (f.geometry?.type !== "LineString" && f.geometry?.type !== "MultiLineString") ||
        !Array.isArray(f.geometry.coordinates)
      )
        return undefined;
      const id = f.properties?.id;
      const live = id ? liveMap[id] : undefined;
      const ratio = num(live?.ratio);
      const mins = num(live?.mins);
      const labelParts = [
        live?.level,
        mins !== undefined ? `${Math.round(mins)} min` : undefined,
        ratio !== undefined ? `${ratio.toFixed(2)}×` : undefined,
      ].filter(Boolean);
      return {
        type: "Feature",
        geometry: f.geometry,
        properties: {
          title: f.properties?.name || id || "Kinshasa artery",
          value: ratio,
          label: labelParts.join(" · ") || undefined,
          time,
          key: id ?? f.properties?.name,
          extra: {
            zones: f.properties?.zones_en ?? f.properties?.zones_fr ?? null,
            level: live?.level ?? null,
            travel_minutes: mins !== undefined ? Math.round(mins) : null,
            free_flow_minutes: num(live?.staticMins) !== undefined ? Math.round(num(live?.staticMins)!) : null,
          },
        },
      };
    });
    return compact(out);
  },
});
