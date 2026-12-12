import { defineSource } from "../lib/define.ts";
import { jobsPerCity } from "./_city-jobs.ts";

export default defineSource({
  id: "philippines-job-openings",
  name: "Job openings in the Philippines",
  repo: "yanicells/SimplifyTrabaho",
  category: "society",
  theme: "economy",
  description:
    "Open job postings on company career pages that name a Philippine city (country-wide and remote ones left out).",
  unit: "open postings",
  color: "#4dffa6",
  license: "CC0-1.0; job postings remain the companies' property; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/listings.json"), { maxBytes: 60_000_000 });
    if (!Array.isArray(d.listings)) throw new Error("listings.json: no listings");
    if (!(Date.now() - Date.parse(d.updatedAt) < 14 * 86_400_000)) throw new Error(`stale: ${d.updatedAt}`);
    const ads = d.listings.flatMap((l: any) => {
      if (!l.active || l.workSetup === "remote") return [];
      const found = new Map<string, ReturnType<typeof ctx.gaz.city>>();
      for (const raw of l.locations ?? []) {
        // "Taguig, Metro Manila, Philippines" → "Taguig"; "Manila (One Ayala Tower 2)" → "Manila".
        const first = String(raw)
          .split(/[,(|/;]| - /)[0]
          .replace(/Philippines/i, "")
          .trim();
        const city = ctx.gaz.city(first, "PH") ?? ctx.gaz.city(first.replace(/ City$/i, ""), "PH");
        if (city) found.set(city.name, city);
      }
      return [...found.values()].map((city) => ({ city, employer: String(l.company ?? "") }));
    });
    return jobsPerCity(ads, { url: `https://github.com/${this.repo}`, time: d.updatedAt, noun: "posting" });
  },
});
