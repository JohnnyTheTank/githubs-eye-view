import { compact, defineSource, point } from "../lib/define.ts";

interface HawkerFeature {
  geometry?: { type?: string; coordinates?: [number, number, number?] };
  properties?: {
    name?: string;
    address?: string;
    hours?: string;
    recommendations?: string;
  };
}

export default defineSource({
  id: "singapore-hawkers",
  name: "Hawker stalls in Singapore",
  repo: "datascapesg/help-our-hawkers",
  category: "society",
  theme: "culture",
  description:
    "A hawker food stall in Singapore with its opening hours and recommended dishes, as the community listed it in 2021.",
  color: "#fb923c",
  license: "unspecified",
  // The repository commits daily, but the list itself has not changed since August 2021.
  cadence: "static",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: HawkerFeature[] }>(ctx.raw(this.repo, "main", "stalls.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("Expected features array in stalls.geojson");
    // Drop `contributor` (Reddit handles) per ADR 0008.
    return compact(
      fc.features.map((f, i) => {
        if (f.geometry?.type !== "Point") return undefined;
        const p = f.properties ?? {};
        const lon = f.geometry.coordinates?.[0];
        const lat = f.geometry.coordinates?.[1];
        return point(lon, lat, {
          title: p.name?.trim() || "Hawker stall",
          label: p.recommendations?.trim()?.slice(0, 80) || undefined,
          key: `${p.name ?? i}@${lon},${lat}`,
          extra: {
            address: p.address ?? null,
            hours: p.hours ?? null,
            recommended: p.recommendations ?? null,
          },
        });
      }),
    );
  },
});
