import { defineSource } from "../lib/define.ts";
import { venueWeek } from "./_venue-shows.ts";

export default defineSource({
  id: "portland-cinema-screenings",
  name: "Independent cinema screenings in Portland",
  repo: "mattlohkamp/small-screens-pdx",
  category: "society",
  theme: "culture",
  description: "An independent cinema in Portland, Oregon, with its screenings over the next week.",
  unit: "screenings this week",
  color: "#d8b4fe",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "public/data/showtimes.json"));
    if (!Array.isArray(d.venues) || !Array.isArray(d.films)) throw new Error("showtimes.json: unexpected shape");
    return venueWeek(
      d.venues.map((v: any) => ({ id: v.id, name: v.name, lon: v.lng, lat: v.lat, url: v.website })),
      d.films.flatMap((f: any) =>
        (f.showtimes ?? []).map((s: any) => ({ venue: s.venue_id, film: f.title, start: String(s.datetime ?? "") })),
      ),
    );
  },
});
