import { compact, defineSource, type GeoFeature, num } from "../lib/define.ts";

interface DistrictGeo {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: [number, number][][] };
  properties?: { id?: string; name?: string; name_km?: string };
}

interface Snapshot {
  date?: string;
  districts?: Record<string, { level?: number; score?: number }>;
}

const LEVELS: Record<number, string> = {
  0: "Low",
  1: "Moderate",
  2: "High",
  3: "Severe",
};

export default defineSource({
  id: "phnom-penh-flood-risk",
  name: "Flood risk in Phnom Penh",
  repo: "chhounk/FloodKH",
  category: "nature",
  theme: "hazards",
  style: "fill",
  description: "One of Phnom Penh's 14 districts with its latest daily modelled flood-risk score.",
  color: "#38bdf8",
  unit: "risk score",
  license: "MIT",
  cadence: "daily",
  async collect(ctx) {
    const [geo, hist] = await Promise.all([
      ctx.json<{ features?: DistrictGeo[] }>(ctx.raw(this.repo, "main", "data/geojson/phnom_penh_districts.geojson")),
      ctx.json<{ snapshots?: Snapshot[] }>(ctx.raw(this.repo, "main", "data/flood_history.json")),
    ]);
    if (!Array.isArray(geo.features)) throw new Error("Expected features in phnom_penh_districts.geojson");
    const snaps = hist.snapshots ?? [];
    const latest = snaps[snaps.length - 1];
    if (!latest?.districts) throw new Error("Expected snapshots in flood_history.json");
    const out: (GeoFeature | undefined)[] = geo.features.map((f) => {
      const id = f.properties?.id;
      if (!id || f.geometry?.type !== "Polygon") return undefined;
      const reading = latest.districts?.[id];
      const score = num(reading?.score);
      const lvl = num(reading?.level);
      const lvlName = lvl !== undefined ? (LEVELS[lvl] ?? `Level ${lvl}`) : undefined;
      return {
        type: "Feature",
        geometry: f.geometry,
        properties: {
          title: f.properties?.name || id,
          value: score,
          label: score !== undefined ? `${score}/100${lvlName ? ` (${lvlName})` : ""}` : lvlName,
          time: latest.date ? `${latest.date}T00:00:00Z` : undefined,
          key: id,
          extra: {
            khmer_name: f.properties?.name_km ?? null,
            risk_score: score ?? null,
            risk_level: lvlName ?? null,
          },
        },
      };
    });
    return compact(out);
  },
});
