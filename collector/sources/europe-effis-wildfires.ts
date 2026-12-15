import { compact, defineSource, num, point } from "../lib/define.ts";

interface EffisFire {
  name?: string;
  place?: string;
  country?: string;
  cc?: string;
  date?: string;
  ha?: number;
  lat?: number;
  lon?: number;
}

interface FiresPayload {
  fetchedAt?: string;
  es?: { recent?: EffisFire[] };
  eu?: { recent?: EffisFire[] };
}

export default defineSource({
  id: "europe-effis-wildfires",
  name: "Recent wildfires in Europe (EFFIS)",
  repo: "penguinjournals/hectareometro",
  category: "nature",
  theme: "hazards",
  description: "A recent wildfire in Spain or elsewhere in Europe tracked by EFFIS, sized by burnt area in hectares.",
  color: "#ff7a00",
  unit: "ha",
  license: "Copernicus EFFIS open data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<FiresPayload>(ctx.raw(this.repo, "master", "data/fires.json"));
    const all = [...(data.es?.recent ?? []), ...(data.eu?.recent ?? [])];
    const seen = new Set<string>();
    return compact(
      all.map((f) => {
        const key = `${f.cc ?? ""}:${f.name ?? ""}:${f.date ?? ""}:${f.lat},${f.lon}`;
        if (seen.has(key)) return undefined;
        seen.add(key);
        const ha = num(f.ha);
        const title = [f.name, f.place, f.country].filter(Boolean).join(", ");
        return point(f.lon, f.lat, {
          title: title || "Wildfire",
          value: ha,
          label: ha !== undefined ? `${Math.round(ha).toLocaleString("en-US")} ha` : undefined,
          time: f.date ? `${f.date}T00:00:00Z` : data.fetchedAt,
          key,
          extra: {
            burnt_ha: ha ?? null,
            country: f.country ?? null,
            date: f.date ?? null,
          },
        });
      }),
    );
  },
});
