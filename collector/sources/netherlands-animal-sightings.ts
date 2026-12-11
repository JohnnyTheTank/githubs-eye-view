import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 30;

type Sighting = {
  id: number;
  name: string;
  sci: string;
  label: string | null;
  lat: number;
  lng: number;
  place: string | null;
  seenAt: string;
  rarity: string | null;
  src: string | null;
  url: string | null;
};

export default defineSource({
  id: "netherlands-animal-sightings",
  name: "Notable animal sightings in the Netherlands",
  repo: "DB-Monti/Animal-Radar-Data",
  category: "nature",
  theme: "wildlife",
  description:
    "A sighting of a notable wild animal in the Netherlands during the past 30 days, from GBIF and iNaturalist records.",
  color: "#8bd450",
  license: "unspecified",
  async collect(ctx) {
    const index = await ctx.json<{ tiles: { file: string }[] }>(ctx.raw(this.repo, "main", "data/index.json"));
    if (!Array.isArray(index.tiles)) throw new Error("index.json: no tiles array");
    const tiles = await Promise.all(
      index.tiles.map((t) => ctx.json<Sighting[]>(ctx.raw(this.repo, "main", `data/${t.file}`))),
    );
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      tiles
        .flat()
        .filter((s) => s.seenAt >= cutoff)
        .map((s) =>
          point(s.lng, s.lat, {
            // Common names are Dutch; the scientific name makes them readable everywhere.
            title: `${s.sci} (${s.name})`,
            time: `${s.seenAt}T12:00:00Z`,
            url: s.url ?? undefined,
            key: String(s.id),
            extra: { group: s.label, rarity: s.rarity, place: s.place, source: s.src },
          }),
        ),
    );
  },
});
