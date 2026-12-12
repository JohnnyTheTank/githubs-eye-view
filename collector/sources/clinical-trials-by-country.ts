import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "clinical-trials-by-country",
  name: "Clinical trials looking for participants",
  repo: "ConorsCode/open-trials-data",
  category: "society",
  theme: "health",
  description:
    "How many interventional clinical trials registered at ClinicalTrials.gov are recruiting with a site in a country.",
  unit: "recruiting trials",
  color: "#4cc9f0",
  license: "Data republished from ClinicalTrials.gov (US National Library of Medicine); code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/trials.csv")));
    if (rows.length < 5000 || !("locationCountries" in rows[0]) || !("phase" in rows[0]))
      throw new Error("trials.csv: unexpected columns");
    // Spellings of ClinicalTrials.gov that the gazetteer does not know.
    const alias: Record<string, string> = {
      "Turkey (Türkiye)": "TR",
      Czechia: "CZ",
      "Congo, The Democratic Republic of the": "CD",
    };
    const countries = new Map<string, { lon: number; lat: number; name: string; trials: number; late: number }>();
    for (const r of rows) {
      for (const name of new Set(r.locationCountries.split(";").map((s) => s.trim()))) {
        if (!name) continue;
        const c = ctx.gaz.country(alias[name] ?? name);
        if (!c) continue;
        const entry = countries.get(c.iso2) ?? { lon: c.lon, lat: c.lat, name: c.name, trials: 0, late: 0 };
        entry.trials++;
        if (r.phase.includes("PHASE3")) entry.late++;
        countries.set(c.iso2, entry);
      }
    }
    const features = compact(
      [...countries.values()].map((c) =>
        point(c.lon, c.lat, {
          title: c.name,
          value: c.trials,
          label: `${c.trials.toLocaleString("en-US")} trials`,
          url: `https://clinicaltrials.gov/search?locStr=${encodeURIComponent(c.name)}&aggFilters=status:rec,studyType:int`,
          extra: { recruiting: c.trials, of_which_phase_3: c.late },
        }),
      ),
    );
    if (features.length < 100) throw new Error("trials.csv: hardly any countries");
    return features;
  },
});
