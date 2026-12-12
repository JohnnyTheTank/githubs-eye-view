import { defineSource } from "../lib/define.ts";
import type { City } from "../lib/gazetteer.ts";
import { jobsPerCity } from "./_city-jobs.ts";

/** The finance centres by the name the ads use, so that "London" is not London, Ontario. */
const COUNTRY: Record<string, string> = {
  "New York": "US",
  London: "GB",
  "Hong Kong": "HK",
  Chicago: "US",
  Singapore: "SG",
  Boston: "US",
  Amsterdam: "NL",
  Sydney: "AU",
  Paris: "FR",
  Dublin: "IE",
  Toronto: "CA",
  Cambridge: "GB",
  Berkeley: "US",
  Princeton: "US",
  Norwalk: "US",
  Wilmington: "US",
};

/** Spellings the gazetteer does not know. */
const ALIAS: Record<string, string> = {
  Bangalore: "Bengaluru",
  Gurgaon: "Gurugram",
  "Central Hong Kong": "Hong Kong",
  "Central Singapore": "Singapore",
  "Washington DC": "Washington",
  "Taipei City": "Taipei",
};

/** US state where several towns share a name. */
const STATE: Record<string, string> = { Princeton: "NJ", Norwalk: "CT", Wilmington: "DE" };

/** Finance towns below the gazetteer's size limit (town centre, from map knowledge). */
const TOWNS: Record<string, [number, number]> = {
  Greenwich: [-73.6285, 41.0262],
  "Bala Cynwyd": [-75.234, 40.0076],
};

/** Parts of an address ("Yerevan · Armenia") that would otherwise resolve to an unrelated town. */
const NOT_A_CITY = new Set(["Armenia", "Central", "Hamilton", "Virginia"]);

export default defineSource({
  id: "quant-finance-jobs",
  name: "Quant finance job openings",
  repo: "kadoa-org/quant-jobs",
  category: "society",
  theme: "economy",
  description: "Open positions at trading firms, hedge funds and asset managers in a city, posted in the past 90 days.",
  unit: "openings",
  color: "#b8f25a",
  license: "Postings from the firms' public careers pages, provided for research; repository MIT",
  async collect(ctx) {
    const jobs = await ctx.json(ctx.raw(this.repo, "main", "public/data/jobs.json"));
    if (!Array.isArray(jobs) || !jobs.length || !("locations" in jobs[0]))
      throw new Error("jobs.json: unexpected format");
    const newest = jobs.reduce((m: string, j: any) => (j.dateAdded && j.dateAdded > m ? j.dateAdded : m), "");
    if (!(Date.now() - Date.parse(newest) < 14 * 86_400_000)) throw new Error(`stale: ${newest}`);
    const cutoff = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
    const ads = jobs
      .filter((j: any) => String(j.datePosted ?? j.dateAdded) >= cutoff)
      .flatMap((j: any) =>
        (j.locations ?? []).map((l: string) => {
          // "Bala Cynwyd (Greater Philadelphia)", "Stamford · New York", "Austin, TX".
          const raw = String(l).split(/[(·,]/)[0].trim();
          const name = ALIAS[raw] ?? raw;
          const town = TOWNS[name];
          const city: City | undefined = town
            ? { name, lon: town[0], lat: town[1], cc: "US", admin1: "", pop: 0 }
            : NOT_A_CITY.has(name)
              ? undefined
              : ctx.gaz.city(name, COUNTRY[name], STATE[name]);
          return { city, employer: String(j.firmName ?? "") };
        }),
      );
    return jobsPerCity(ads, {
      url: `https://github.com/${this.repo}`,
      time: new Date(newest).toISOString(),
      noun: "opening",
    });
  },
});
