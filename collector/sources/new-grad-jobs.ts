import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Abbreviations used in the listings that the gazetteer does not know ("New York, NY" would give the state). */
const ALIASES: Record<string, string> = {
  NYC: "New York City, NY",
  "New York, NY": "New York City, NY",
  SF: "San Francisco, CA",
  LA: "Los Angeles, CA",
  DC: "Washington, DC",
};

export default defineSource({
  id: "new-grad-jobs",
  name: "Tech new-grad job openings",
  repo: "SimplifyJobs/New-Grad-Positions",
  category: "society",
  theme: "economy",
  description: "Number of open new-graduate tech job postings in a city (remote and country-wide postings left out).",
  unit: "open postings",
  color: "#3ddc97",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "dev", ".github/scripts/listings.json"), {
      maxBytes: 60_000_000,
    });
    if (!Array.isArray(list)) throw new Error("listings.json: not an array");
    const agg = new Map<
      string,
      { name: string; lon: number; lat: number; n: number; companies: Map<string, number> }
    >();
    for (const job of list) {
      if (!job.active || job.is_visible === false || !Array.isArray(job.locations)) continue;
      for (const raw of job.locations) {
        const text = ALIASES[String(raw).trim()] ?? String(raw);
        if (/remote/i.test(text)) continue;
        const p = ctx.gaz.place(text);
        // Only city hits: a bare country or state would pile up at its centre.
        if (!p || !("pop" in p)) continue;
        const key = `${p.name}|${p.lat}|${p.lon}`;
        const a = agg.get(key) ?? { name: text, lon: p.lon, lat: p.lat, n: 0, companies: new Map() };
        a.n++;
        if (job.company_name) a.companies.set(job.company_name, (a.companies.get(job.company_name) ?? 0) + 1);
        agg.set(key, a);
      }
    }
    const out: GeoFeature[] = [];
    for (const a of agg.values()) {
      const top = [...a.companies].sort((x, y) => y[1] - x[1]).slice(0, 5);
      const f = point(a.lon, a.lat, {
        title: a.name,
        value: a.n,
        label: `${a.n} posting${a.n === 1 ? "" : "s"}`,
        extra: { top_companies: top.map(([c, n]) => `${c} (${n})`).join(", ") || null },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
