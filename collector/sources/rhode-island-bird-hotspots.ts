import { compact, defineSource, point } from "../lib/define.ts";

type Site = [string, string, number, number, number, ...unknown[]];

export default defineSource({
  id: "rhode-island-bird-hotspots",
  name: "Birding hotspots (Rhode Island)",
  repo: "RyanPocasset/RIAvianFlux",
  category: "nature",
  theme: "wildlife",
  description: "A Rhode Island birding hotspot with the number of species recorded there in the latest week.",
  unit: "species",
  color: "#6fffe9",
  license: "unspecified",
  async collect(ctx) {
    const index = await ctx.json<{ weeks?: { week: string }[] }>(ctx.raw(this.repo, "main", "data/index.json"));
    const week = index.weeks?.[0]?.week;
    if (!week) throw new Error("index.json: no weeks");
    const d = await ctx.json<{ end: string; sites?: Site[]; detections?: Record<string, [number, number][]> }>(
      ctx.raw(this.repo, "main", `data/weeks/${week}.json`),
    );
    if (!Array.isArray(d.sites) || !d.detections) throw new Error(`${week}.json: no sites`);
    // detections: species code → [site index, visits with the species]
    const species = new Array(d.sites.length).fill(0);
    for (const hits of Object.values(d.detections)) for (const [i] of hits) species[i]++;
    return compact(
      d.sites.map(([id, name, lat, lon, visits], i) =>
        point(lon, lat, {
          title: name,
          value: species[i],
          label: `${species[i]} species`,
          time: `${d.end}T12:00:00Z`,
          url: `https://ebird.org/hotspot/${id}`,
          extra: { species: species[i], checklists_used: visits, week },
        }),
      ),
    );
  },
});
