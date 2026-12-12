import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface GymRow {
  id?: string;
  gym_uuid?: string;
  name?: string;
  Name?: string;
  city?: string;
  City?: string;
  country?: string;
  Country?: string;
  latitude?: number;
  longitude?: number;
  Latitude?: number;
  Longitude?: number;
}

const BOARDS = [
  { path: "data/kilterboardapp.json", brand: "Kilter Board" },
  { path: "data/tensionboardapp2.json", brand: "Tension Board" },
  { path: "data/moonboard.json", brand: "MoonBoard" },
  { path: "data/grasshopperboardapp.json", brand: "Grasshopper Board" },
  { path: "data/decoyboardapp.json", brand: "Decoy Board" },
  { path: "data/soillboardapp.json", brand: "So iLL Board" },
  { path: "data/touchstoneboardapp.json", brand: "Touchstone Board" },
] as const;

export default defineSource({
  id: "climbing-boards",
  name: "LED climbing training boards",
  repo: "Stevie-Ray/hangtime-climbing-boards",
  category: "society",
  theme: "culture",
  description: "A climbing gym worldwide equipped with an LED training board (Kilter, Tension, MoonBoard and others).",
  color: "#f472b6",
  license: "Unlicense",
  cadence: "daily",
  async collect(ctx) {
    const sets = await Promise.all(
      BOARDS.map(async (b) => ({
        brand: b.brand,
        data: await ctx.json<{ gyms?: GymRow[] }>(ctx.raw(this.repo, "main", b.path)),
      })),
    );
    const items: {
      lon: unknown;
      lat: unknown;
      title: string;
      brand: string;
      city?: string;
      country?: string;
      key: string;
    }[] = [];
    const seen = new Set<string>();
    for (const { brand, data } of sets) {
      for (const g of data.gyms ?? []) {
        const lon = g.longitude ?? g.Longitude;
        const lat = g.latitude ?? g.Latitude;
        const rawName = (g.name ?? g.Name ?? "").replace(/^"|"$/g, "").trim();
        const key = `${brand}:${g.gym_uuid ?? g.id ?? `${rawName}@${lon},${lat}`}`;
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({
          lon,
          lat,
          title: rawName || brand,
          brand,
          city: g.city ?? g.City,
          country: g.country ?? g.Country,
          key,
        });
      }
    }
    const chosen = sampleByKey(items, MAX_FEATURES, (x) => x.key);
    return compact(
      chosen.map((x) =>
        point(x.lon, x.lat, {
          title: x.title,
          label: x.brand,
          key: x.key,
          extra: {
            board: x.brand,
            city: x.city ?? null,
            country: x.country ?? null,
          },
        }),
      ),
    );
  },
});
