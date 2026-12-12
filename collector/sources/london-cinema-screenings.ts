import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 7;
/** Lists every venue with its place, and names the release that holds the matching files. */
const INDEX = "https://clusterflick.com/datasets/index.json";

type Venue = { name: string; type?: string; url?: string; geo?: { lat: number; lon: number } };
type Showing = { title?: string; performances?: { time?: number }[] };

export default defineSource({
  id: "london-cinema-screenings",
  name: "London film screenings",
  repo: "clusterflick/data-transformed",
  category: "society",
  theme: "culture",
  description: "Every London cinema and venue showing films, sized by its screenings in the coming week.",
  unit: "screenings (7 days)",
  color: "#f15bb5",
  license:
    "CC BY 4.0, screening data from Clusterflick (clusterflick.com), counted per venue by GitHub's Eye View; code MIT",
  async collect(ctx) {
    const index = await ctx.json<{ venues?: Record<string, Venue>; releases?: { data?: { tag?: string } } }>(INDEX);
    const tag = index.releases?.data?.tag;
    const venues = Object.entries(index.venues ?? {});
    if (!tag || venues.length < 100) throw new Error("datasets/index.json: unexpected format");
    const from = Date.now();
    const to = from + DAYS * 86_400_000;
    const out = [];
    // One small file per venue; fetch a few at a time. The themoviedb fields in them are not licensed and not read.
    for (let i = 0; i < venues.length; i += 16) {
      out.push(
        ...(await Promise.all(
          venues.slice(i, i + 16).map(async ([id, v]) => {
            const file = `https://github.com/${this.repo}/releases/download/${tag}/${encodeURIComponent(id)}`;
            const showings = await ctx.json<Showing[]>(file);
            if (!Array.isArray(showings)) throw new Error(`${id}: not a list of showings`);
            const films = new Set<string>();
            let shows = 0;
            let next = to;
            for (const s of showings) {
              for (const p of s.performances ?? []) {
                const time = num(p.time);
                if (time === undefined || time < from || time > to) continue;
                shows++;
                films.add(s.title ?? "");
                next = Math.min(next, time);
              }
            }
            if (!shows) return undefined;
            return point(v.geo?.lon, v.geo?.lat, {
              title: v.name,
              value: shows,
              label: `${shows} screenings`,
              time: new Date(next).toISOString(),
              url: v.url,
              extra: { films: films.size, venue_type: v.type ?? null },
            });
          }),
        )),
      );
    }
    return compact(out);
  },
});
