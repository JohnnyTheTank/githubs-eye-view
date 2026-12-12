import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";
import type { City, Gazetteer } from "../lib/gazetteer.ts";

/** City states and cities whose name is also a state's. */
const ALSO_CITIES = new Set(["Singapore", "Hong Kong", "New York", "Washington"]);

/** A city, or nothing: countries, states, "Remote" and the like are not placed. */
function cityOf(gaz: Gazetteer, text: string): City | undefined {
  // "San Mateo, CA United States" lacks a comma.
  const parts = text
    .replace(/ ([A-Z]{2}) United States/, " $1, United States")
    .split(",")
    .map((p) => p.trim());
  const [first, second] = parts;
  if (!ALSO_CITIES.has(first) && (gaz.country(first) || gaz.usState(first))) return undefined;
  const country = parts.length > 1 ? gaz.country(parts.at(-1)) : undefined;
  const state = gaz.usState(second);
  if (state && (parts.length === 2 || country?.iso2 === "US")) {
    // A named state has to match: better no dot than a namesake elsewhere.
    const city = gaz.city(first, "US", state.abbr);
    if (city?.admin1 === state.abbr) return city;
    // "Tbilisi, Georgia" is the country.
    const namesake = gaz.country(second);
    return namesake && namesake.iso2 !== "US" && parts.length === 2 ? gaz.city(first, namesake.iso2) : undefined;
  }
  return gaz.city(first, country?.iso2);
}

export default defineSource({
  id: "tech-company-openings",
  name: "Tech company job openings by city",
  repo: "ConorsCode/open-jobs-data",
  category: "society",
  theme: "economy",
  description: "Open positions that a set of well-known tech companies list on their own job boards for this city.",
  unit: "open positions",
  color: "#22b8cf",
  license: "Job postings belong to the respective employers, republished from their public feeds; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/jobs.csv")), ",");
    if (!rows.length || !("locations" in rows[0]) || !("company" in rows[0]))
      throw new Error("jobs.csv: unexpected columns");
    const scraped = rows[0].scrapedAt;
    if (!(Date.now() - Date.parse(scraped) < 14 * 86_400_000)) throw new Error(`stale: scraped ${scraped}`);
    const weekAgo = Date.parse(scraped) - 7 * 86_400_000;

    const cities = new Map<string, { city: City; all: number; week: number; companies: Map<string, number> }>();
    for (const r of rows) {
      const seen = new Set<string>();
      for (const part of (r.locations || "").split(/\s*[|;]\s*|\s+\/\s+/)) {
        const city = cityOf(ctx.gaz, part);
        if (!city) continue;
        const key = `${city.name}|${city.cc}|${city.admin1}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = cities.get(key) ?? { city, all: 0, week: 0, companies: new Map<string, number>() };
        c.all++;
        if (Date.parse(r.postedAt) >= weekAgo) c.week++;
        c.companies.set(r.company, (c.companies.get(r.company) ?? 0) + 1);
        cities.set(key, c);
      }
    }

    return compact(
      [...cities.values()]
        .filter((c) => c.all >= 3)
        .map((c) =>
          point(c.city.lon, c.city.lat, {
            title: `${c.city.name}, ${c.city.cc === "US" ? c.city.admin1 : c.city.cc}`,
            value: c.all,
            label: `${c.all} openings`,
            time: scraped,
            extra: {
              posted_last_7_days: c.week,
              companies_hiring: c.companies.size,
              most_openings: [...c.companies]
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([name, n]) => `${name} (${n})`)
                .join(", "),
            },
          }),
        ),
    );
  },
});
