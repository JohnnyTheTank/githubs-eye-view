import { defineSource } from "../lib/define.ts";
import type { City } from "../lib/gazetteer.ts";
import { jobsPerCity } from "./_city-jobs.ts";

export default defineSource({
  id: "dach-student-tech-jobs",
  name: "Student and junior tech jobs (Germany, Austria, Switzerland)",
  repo: "heynish/werkstudent-praktikum-jobs",
  category: "society",
  theme: "economy",
  description: "Open working-student, internship and junior positions at tech employers in a German-speaking city.",
  unit: "open postings",
  color: "#2fd37a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "jobs.json"));
    if (!Array.isArray(d.roles)) throw new Error("jobs.json: no roles");
    if (!(Date.now() - Date.parse(d.generated_at) < 14 * 86_400_000)) throw new Error(`stale: ${d.generated_at}`);
    const ads = d.roles.map((r: any) => {
      // "Aachen, NRW, Germany": only entries that resolve to a city count.
      const p = ctx.gaz.place(String(r.location ?? ""));
      const city = p && "pop" in p ? (p as City) : undefined;
      return {
        city: city && ["DE", "AT", "CH"].includes(city.cc) ? city : undefined,
        employer: String(r.company ?? ""),
      };
    });
    return jobsPerCity(ads, { url: `https://github.com/${this.repo}`, time: d.generated_at, noun: "posting" });
  },
});
