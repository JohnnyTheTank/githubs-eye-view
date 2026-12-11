import { compact, defineSource, num, point } from "../lib/define.ts";

type Station = {
  code: string;
  name: string;
  brand: string | null;
  state: string;
  prices: Record<string, number>;
  updated: string | null;
  lat: number;
  lng: number;
};

export default defineSource({
  id: "australia-fuel-prices",
  name: "Fuel prices in Australia",
  repo: "jande425/aus-fuel-data-public",
  category: "society",
  theme: "economy",
  description:
    "A fuel station in Australia with its latest price for regular unleaded (U91), from the state fuel price schemes.",
  unit: "cents per litre",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ stations: Station[] }>(ctx.raw(this.repo, "main", "data/AUS/latest.json"));
    if (!Array.isArray(d.stations)) throw new Error("latest.json: no stations array");
    return compact(
      d.stations.map((s) => {
        const u91 = num(s.prices?.U91) ?? num(s.prices?.E10);
        // A few stations report nonsense such as 22.5 c/L.
        if (u91 === undefined || u91 < 100 || u91 > 400) return undefined;
        return point(s.lng, s.lat, {
          title: s.name,
          value: u91,
          label: `${u91} c/L`,
          time: s.updated ?? undefined,
          key: s.code,
          extra: {
            brand: s.brand,
            state: s.state,
            fuel: num(s.prices?.U91) !== undefined ? "U91" : "E10",
            diesel: num(s.prices?.Diesel) ?? null,
          },
        });
      }),
    );
  },
});
