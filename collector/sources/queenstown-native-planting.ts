import { compact, defineSource, point } from "../lib/define.ts";

interface Area {
  slug: string;
  name: string;
  lat: number | null;
  lng: number | null;
}
interface Planting {
  area: string;
  season: string;
  deactivated_at?: string | null;
  lines: { species: string; quantity?: number | null }[];
}

/** "spring-2025" as a sortable number. In New Zealand autumn comes before spring in the same year. */
function seasonRank(season: string): number {
  const [half, year] = season.split("-");
  return Number(year) + (half === "spring" ? 0.5 : 0);
}

export default defineSource({
  id: "queenstown-native-planting",
  name: "Native tree planting (Queenstown, NZ)",
  repo: "qtn-community-tech-lab/whakatipu-planting-records",
  category: "nature",
  theme: "environment",
  description: "Native plants that volunteers have put in the ground at a restoration site around Lake Wakatipu.",
  unit: "plants",
  color: "#6fe06a",
  license: "unspecified",
  // Planting records are added after a season, not month by month.
  cadence: "yearly",
  async collect(ctx) {
    const areas = await ctx.json<Area[]>(ctx.raw(this.repo, "main", "data/site_areas.json"));
    const plantings = await ctx.json<Planting[]>(ctx.raw(this.repo, "main", "data/plantings.json"));
    if (!Array.isArray(areas) || !Array.isArray(plantings)) throw new Error("planting data: expected arrays");

    const totals = new Map<string, { plants: number; species: Set<string>; last: string }>();
    for (const p of plantings) {
      if (p.deactivated_at) continue;
      const t = totals.get(p.area) ?? { plants: 0, species: new Set<string>(), last: p.season };
      for (const line of p.lines) {
        if (!line.quantity) continue;
        t.plants += line.quantity;
        t.species.add(line.species);
      }
      if (seasonRank(p.season) > seasonRank(t.last)) t.last = p.season;
      totals.set(p.area, t);
    }

    return compact(
      areas.map((a) => {
        const t = totals.get(a.slug);
        if (!t?.plants || a.lat === null || a.lng === null) return undefined;
        // Some names carry a person's first name in brackets.
        const title = a.name.replace(/\s*\([^)]*\)/g, "");
        return point(Math.round(a.lng * 1000) / 1000, Math.round(a.lat * 1000) / 1000, {
          title,
          value: t.plants,
          label: `${t.plants.toLocaleString("en-US")} plants`,
          url: "https://github.com/qtn-community-tech-lab/whakatipu-planting-records",
          extra: { plants: t.plants, species: t.species.size, last_season: t.last.replace("-", " ") },
        });
      }),
    );
  },
});
