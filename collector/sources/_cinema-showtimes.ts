import { compact, type GeoFeature, point, type SourceContext } from "../lib/define.ts";

/** English name and approximate [lon, lat] of each cinema, keyed by the name the scraper writes. */
export type Cinemas = Record<string, [string, number, number]>;

const DAYS = 7;

/** Screenings per cinema over the next week, from a jakobng/cinema-scrapers showtimes.json. */
export async function weekOfScreenings(
  ctx: SourceContext,
  url: string,
  cinemas: Cinemas,
  utcOffsetHours: number,
): Promise<GeoFeature[]> {
  const rows = await ctx.json<any[]>(url);
  if (!Array.isArray(rows) || !rows[0]?.cinema_name || !rows[0]?.date_text) {
    throw new Error("showtimes.json: unexpected shape");
  }
  const local = (ms: number) => new Date(ms + utcOffsetHours * 3_600_000).toISOString().slice(0, 10);
  const today = local(Date.now());
  const last = local(Date.now() + (DAYS - 1) * 86_400_000);
  const shows = new Map<string, { count: number; films: Set<string> }>();
  for (const r of rows) {
    if (r.date_text < today || r.date_text > last) continue;
    const c = shows.get(r.cinema_name) ?? { count: 0, films: new Set<string>() };
    c.count++;
    c.films.add(String(r.movie_title_en || r.tmdb_title_en || r.movie_title || "").trim());
    shows.set(r.cinema_name, c);
  }
  const out = compact(
    [...shows].map(([name, s]) => {
      const cinema = cinemas[name];
      if (!cinema) return undefined;
      const films = [...s.films].filter(Boolean);
      return point(cinema[1], cinema[2], {
        title: cinema[0],
        value: s.count,
        label: `${s.count} screenings this week`,
        extra: { local_name: name, films: films.length, some_films: films.slice(0, 8).join(", ") },
      });
    }),
  );
  if (!out.length) throw new Error("showtimes.json: nothing on this week");
  return out;
}
