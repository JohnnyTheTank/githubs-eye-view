import { compact, defineSource, point } from "../lib/define.ts";

interface Station {
  code?: string;
  name?: string;
  city?: string;
  country_code?: string;
  latitude?: number;
  longitude?: number;
}

export default defineSource({
  id: "major-train-stations",
  name: "Major railway stations",
  repo: "brandondatasets/train-stations",
  category: "transport",
  theme: "transit",
  description: "A major passenger railway station, from a hand-picked list that covers 57 countries.",
  color: "#f0abfc",
  license: "MIT",
  cadence: "static",
  async collect(ctx) {
    const stations = await ctx.json<Station[]>(ctx.raw(this.repo, "main", "data/train-stations.json"));
    if (!Array.isArray(stations)) throw new Error("train-stations.json is not a list");
    return compact(
      stations.map((s) => {
        if (!s.name) return undefined;
        return point(s.longitude, s.latitude, {
          title: s.name,
          label: s.city || undefined,
          key: `${s.country_code}-${s.code}`,
          extra: { city: s.city ?? null, country: s.country_code ?? null, station_code: s.code ?? null },
        });
      }),
    );
  },
});
