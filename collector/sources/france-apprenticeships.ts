import { defineSource } from "../lib/define.ts";
import { jobsPerCity } from "./_city-jobs.ts";

export default defineSource({
  id: "france-apprenticeships",
  name: "Tech apprenticeships in France",
  repo: "Dymayo/alternances-tech-2026",
  category: "society",
  theme: "economy",
  description: "Open work-study (alternance) positions in software, data, security and networks per French city.",
  unit: "open positions",
  color: "#4dffc3",
  license: "Non-profit use only, under the terms of the La bonne alternance API (French government); code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/listings.json"));
    const all = Object.values<any>(d ?? {});
    const open = all.filter((j) => j.active && !j.closed_at);
    if (!open.length) throw new Error("listings.json: no active listings");
    const newest =
      open
        .map((j) => String(j.first_seen))
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(newest) < 14 * 86_400_000)) throw new Error(`stale: newest ${newest}`);
    const ads = open.map((j) => {
      // "190b Boulevard de Charonne 75020 Paris 15e Arrondissement" → "Paris"
      const town = String(j.ville ?? "")
        .replace(/^.*\b\d{5}\s+/, "")
        .replace(/\s+\d+(er|e)\s+Arrondissement.*$/i, "")
        .replace(/\s*\(\d+\)\s*$/, "");
      return { city: ctx.gaz.city(town, "FR"), employer: j.entreprise };
    });
    return jobsPerCity(ads, { url: `https://github.com/${this.repo}`, time: newest, noun: "position" });
  },
});
