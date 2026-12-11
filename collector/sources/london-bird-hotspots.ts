import { compact, defineSource, point } from "../lib/define.ts";

const DAY = 86_400_000;

export default defineSource({
  id: "london-bird-hotspots",
  name: "Bird hotspots (West London)",
  repo: "ModulaMedia/hammersmith-fulham-bird-board",
  category: "nature",
  theme: "wildlife",
  description: "A public birding spot in Hammersmith & Fulham with the species recorded there in the past 30 days.",
  unit: "species",
  color: "#7dff6b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "dist/data/observations.json"));
    if (!Array.isArray(d?.hotspots) || !Array.isArray(d?.records)) throw new Error("observations.json: unexpected");
    const from = new Date(Date.parse(d.updatedAt) - 30 * DAY).toISOString().slice(0, 10);
    return compact(
      d.hotspots.map((h: any) => {
        const recent = d.records.filter((r: any) => r.hotspotId === h.locId && r.date >= from);
        if (recent.length === 0) return undefined;
        const species = [...new Set<string>(recent.map((r: any) => r.species))];
        const latest = recent.reduce((max: string, r: any) => (r.date > max ? r.date : max), "");
        return point(h.lng, h.lat, {
          title: h.name,
          value: species.length,
          label: `${species.length} species`,
          time: `${latest}T12:00:00Z`,
          url: `https://ebird.org/hotspot/${h.locId}`,
          extra: { latest_record: latest, some_species: species.slice(0, 6).join(", ") },
        });
      }),
    );
  },
});
