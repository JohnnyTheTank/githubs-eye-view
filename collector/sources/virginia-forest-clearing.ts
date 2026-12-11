import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const WINDOW_DAYS = 180;

export default defineSource({
  id: "virginia-forest-clearing",
  name: "Forest clearing (Virginia, satellite)",
  repo: "acpatrick/cutline",
  category: "nature",
  theme: "environment",
  description: "A patch of Virginia forest first seen bare on satellite pictures in the past six months.",
  unit: "acres",
  color: "#ffa94d",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "finds.csv")), ",");
    if (!rows[0]?.first_bare_look || !("acres" in rows[0])) throw new Error("finds.csv: unexpected columns");
    const latest =
      rows
        .map((r) => r.first_bare_look)
        .sort()
        .at(-1) ?? "";
    const from = new Date(Date.parse(latest) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows
        .filter((r) => r.tier === "confirmed" && r.likely_field !== "True" && r.first_bare_look >= from)
        .sort((a, b) => Number(b.acres) - Number(a.acres))
        .slice(0, 3000)
        .map((r) => {
          const acres = num(r.acres);
          return point(Math.round(Number(r.lon) * 1000) / 1000, Math.round(Number(r.lat) * 1000) / 1000, {
            title: `Cleared forest, ${r.county}`,
            value: acres,
            label: `${acres} acres`,
            time: `${r.first_bare_look}T12:00:00Z`,
            url: "https://github.com/acpatrick/cutline",
            extra: {
              acres: acres ?? null,
              first_seen_bare: r.first_bare_look,
              last_seen_forest: r.last_forest_look || null,
              note: r.flags || null,
            },
          });
        }),
    );
  },
});
