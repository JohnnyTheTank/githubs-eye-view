import { compact, type GeoFeature, point } from "../lib/define.ts";

export type Venue = { id: string; name: string; lon: number; lat: number; url?: string };
export type Show = { venue: string; film: string; start: string };

const DAYS = 7;

/**
 * Screenings per cinema over the next week. `start` may carry an offset or be local wall-clock time;
 * only its date is compared, with a day of slack so that no time zone loses today's shows.
 */
export function venueWeek(venues: Venue[], shows: Show[], now = Date.now()): GeoFeature[] {
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const first = day(now - 12 * 3_600_000);
  const last = day(now + (DAYS - 1) * 86_400_000);
  const perVenue = new Map<string, { count: number; films: Set<string> }>();
  for (const s of shows) {
    const date = s.start.slice(0, 10);
    if (date < first || date > last) continue;
    const v = perVenue.get(s.venue) ?? { count: 0, films: new Set<string>() };
    v.count++;
    v.films.add(s.film.trim());
    perVenue.set(s.venue, v);
  }
  const out = compact(
    venues.map((v) => {
      const s = perVenue.get(v.id);
      if (!s) return undefined;
      const films = [...s.films].filter(Boolean);
      return point(v.lon, v.lat, {
        title: v.name,
        value: s.count,
        label: `${s.count} screenings this week`,
        url: v.url,
        key: v.id,
        extra: { films: films.length, some_films: films.slice(0, 8).join(", ") },
      });
    }),
  );
  if (!out.length) throw new Error("showtimes: nothing on this week");
  return out;
}
