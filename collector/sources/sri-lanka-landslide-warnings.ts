import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

/** Warning levels of the National Building Research Organisation, as published by the Disaster Management Centre. */
const LEVELS: Record<string, string> = { "1": "Watch", "2": "Alert", "3": "Evacuate" };

export default defineSource({
  id: "sri-lanka-landslide-warnings",
  name: "Landslide warnings in Sri Lanka",
  repo: "nuuuwan/lk_dmc_landslides",
  category: "nature",
  theme: "hazards",
  description:
    "A divisional secretariat area of Sri Lanka under a landslide warning today (1 watch, 2 alert, 3 evacuate).",
  unit: "warning level",
  color: "#c9822b",
  license: "MIT",
  async collect(ctx) {
    const days = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/all.json"));
    const day = Array.isArray(days) ? [...days].sort((a, b) => String(b.date_id).localeCompare(a.date_id))[0] : null;
    if (!day?.level_to_district_to_dsds) throw new Error("all.json: unexpected format");
    if (Date.now() - Date.parse(day.date_id) > 4 * 86_400_000) {
      // No new warning bulletin: nothing is in force.
      return [];
    }
    // Centres of the divisional secretariat areas, from the same author's boundary repository.
    const areas = parseCsv(await ctx.text(ctx.raw("nuuuwan/lk_admin_regions", "main", "data/ents/dsds.tsv")), "\t");
    const byId = new Map(areas.map((a) => [a.id, a]));
    const districts = parseCsv(
      await ctx.text(ctx.raw("nuuuwan/lk_admin_regions", "main", "data/ents/districts.tsv")),
      "\t",
    );
    const districtName = new Map(districts.map((d) => [d.id, d.name]));
    const out: ReturnType<typeof point>[] = [];
    for (const [level, byDistrict] of Object.entries(day.level_to_district_to_dsds as Record<string, any>)) {
      for (const [district, ids] of Object.entries(byDistrict as Record<string, string[]>)) {
        for (const id of ids) {
          const a = byId.get(id);
          if (!a) continue;
          out.push(
            point(a.center_lng, a.center_lat, {
              title: a.name,
              value: Number(level),
              label: `Level ${level}: ${LEVELS[level] ?? "warning"}`,
              time: new Date(day.date_id).toISOString(),
              extra: { district: districtName.get(district) ?? null, date: day.date_id },
            }),
          );
        }
      }
    }
    return compact(out);
  },
});
