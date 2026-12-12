import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 7;

export default defineSource({
  id: "london-cinema-screenings",
  name: "London film screenings",
  repo: "clusterflick/data-combined",
  category: "society",
  theme: "culture",
  description: "Every London cinema and venue showing films, sized by its screenings in the coming week.",
  unit: "screenings (7 days)",
  color: "#f15bb5",
  license: "No licence granted for the data (internal build file of clusterflick.com); code MIT",
  async collect(ctx) {
    // The data ships as an asset of the daily GitHub release.
    const d = await ctx.json(`https://github.com/${this.repo}/releases/latest/download/combined-data.json`);
    if (!d?.venues || !d?.movies) throw new Error("combined-data.json: unexpected format");
    const from = Date.now();
    const to = from + DAYS * 86_400_000;
    const venues = new Map<string, { shows: number; films: Set<string>; next: number }>();
    for (const [movieId, movie] of Object.entries<any>(d.movies)) {
      for (const p of movie.performances ?? []) {
        if (!(p.time >= from && p.time <= to)) continue;
        const venueId = movie.showings?.[p.showingId]?.venueId;
        if (!venueId) continue;
        const v = venues.get(venueId) ?? { shows: 0, films: new Set<string>(), next: p.time };
        v.shows++;
        v.films.add(movieId);
        v.next = Math.min(v.next, p.time);
        venues.set(venueId, v);
      }
    }
    return compact(
      [...venues.entries()].map(([id, s]) => {
        const v = d.venues[id];
        if (!v) return undefined;
        return point(v.geo?.lon, v.geo?.lat, {
          title: v.name,
          value: s.shows,
          label: `${s.shows} screenings`,
          time: new Date(s.next).toISOString(),
          url: v.url,
          extra: { films: s.films.size, venue_type: v.type ?? null },
        });
      }),
    );
  },
});
