import { defineSource } from "../lib/define.ts";
import { venueWeek } from "./_venue-shows.ts";

export default defineSource({
  id: "heartland-cinema-screenings",
  name: "Cinema screenings in the US Midwest",
  repo: "messhart/heartlandcinemap",
  category: "society",
  theme: "culture",
  description: "An arthouse, independent or repertory cinema in the US Midwest with its screenings over the next week.",
  unit: "screenings this week",
  color: "#d8b4fe",
  license: "MIT",
  async collect(ctx) {
    const [venues, shows] = await Promise.all([
      ctx.json<any[]>(ctx.raw(this.repo, "main", "public/venues.json")),
      ctx.json<any[]>(ctx.raw(this.repo, "main", "public/showtimes.json")),
    ]);
    if (!Array.isArray(venues) || !Array.isArray(shows)) throw new Error("venues or showtimes: not an array");
    return venueWeek(
      venues.map((v) => ({ id: v.id, name: `${v.name}, ${v.city}`, lon: v.lng, lat: v.lat, url: v.website })),
      shows.map((s) => ({ venue: s.venue_id, film: String(s.film_title ?? ""), start: String(s.start ?? "") })),
    );
  },
});
