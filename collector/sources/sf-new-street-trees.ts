import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 180;

export default defineSource({
  id: "sf-new-street-trees",
  name: "Newly planted street trees (San Francisco)",
  repo: "simonw/sf-tree-history",
  category: "nature",
  theme: "environment",
  description: "A street tree planted in San Francisco in the last six months.",
  color: "#52b788",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "Street_Tree_List.csv")), ",");
    if (!rows[0] || !("planteddate" in rows[0])) throw new Error("Street_Tree_List.csv: unexpected columns");
    const today = new Date().toISOString().slice(0, 10);
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows
        .filter((r) => r.planteddate >= since && r.planteddate <= today)
        .map((r) => {
          // "Botanical name :: Common name"; either part may be missing.
          const [botanical, common] = r.species.split("::").map((s) => s.trim());
          return point(r.longitude, r.latitude, {
            title: common || botanical || "Street tree",
            label: `planted ${r.planteddate.slice(0, 10)}`,
            time: r.planteddate.slice(0, 10),
            extra: {
              species: botanical || null,
              street: r.onstreet || null,
              neighbourhood: r.analysis_neighborhood || null,
            },
          });
        }),
    );
  },
});
