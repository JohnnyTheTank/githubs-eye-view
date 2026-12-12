import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 45;

const cap = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default defineSource({
  id: "wildlife-trade-cases",
  name: "Wildlife trafficking busts",
  repo: "tarunv13/ichnic",
  category: "nature",
  theme: "wildlife",
  description: "A seizure, arrest or court case about illegal wildlife trade reported in the news in the past 45 days.",
  unit: "news sources",
  color: "#ff2e63",
  license: "CC BY 4.0, credit: Ichnic (tarunv13/ichnic); code MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "web/data/cases.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("cases.geojson: not a FeatureCollection");
    const dates = fc.features.map((f: any) => String(f.properties?.date ?? "")).sort();
    const latest = Date.parse(dates.at(-1));
    const from = new Date(latest - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        if (!p.date || p.date < from) return undefined;
        const [lon, lat] = f.geometry?.coordinates ?? [];
        // The summary is built from kind, species and town; it names no people.
        const species = p.species ? cap(String(p.species)) : "Wildlife";
        return point(lon, lat, {
          title: `${species}: ${String(p.kind ?? "case").replace(/_/g, " ")}`,
          value: p.n_sources,
          label: cap(String(p.kind ?? "case")),
          time: `${p.date}T12:00:00Z`,
          extra: { species: p.species ?? null, country: p.country ?? null, location_precision: p.level ?? null },
        });
      }),
    );
  },
});
