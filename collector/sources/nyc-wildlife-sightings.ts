import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 30;
/** Pets, not wildlife. */
const SKIP = new Set(["Domestic Cat", "Domestic Dog"]);

export default defineSource({
  id: "nyc-wildlife-sightings",
  name: "Wild animals seen in New York City",
  repo: "joshgreenman1973/nyc-wild-census",
  category: "nature",
  theme: "wildlife",
  description: "A wild bird, mammal, reptile or amphibian recorded in New York City in the past 30 days (iNaturalist).",
  color: "#ff8fab",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/sightings.json"));
    if (!Array.isArray(d) || !d.length || !("common" in d[0])) throw new Error("sightings.json: unexpected format");
    const cutoff = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    // Observer names, photos and links to the observers' pages are not used.
    return compact(
      d
        .filter((s: any) => s.date >= cutoff && !SKIP.has(s.common))
        .map((s: any) => {
          const hidden = String(s.place).startsWith("Location withheld");
          // A place that starts with a house number is an address: blur it to about 1 km.
          const address = /^\s*\d/.test(s.place ?? "");
          const r = (x: number) => (address ? Math.round(x * 100) / 100 : x);
          return point(r(s.lon), r(s.lat), {
            title: s.common,
            time: `${s.date}T12:00:00-05:00`,
            extra: {
              scientific_name: s.sci ?? null,
              class: s.class ?? null,
              place: hidden || address ? null : (s.place ?? null),
            },
          });
        }),
    );
  },
});
