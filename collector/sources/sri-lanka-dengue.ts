import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * Sri Lankan health districts [lon, lat], at the district capital (well-known town coordinates).
 * Kalmunai is a separate regional health division on the east coast.
 */
const DISTRICTS: Record<string, [number, number]> = {
  Colombo: [79.8612, 6.9271],
  Gampaha: [79.9925, 7.0873],
  Kalutara: [79.9607, 6.5854],
  Kandy: [80.6337, 7.2906],
  Matale: [80.6234, 7.4675],
  "Nuwara Eliya": [80.7891, 6.9497],
  Galle: [80.221, 6.0535],
  Hambantota: [81.1185, 6.1241],
  Matara: [80.555, 5.9549],
  Jaffna: [80.0255, 9.6615],
  Kilinochchi: [80.377, 9.3803],
  Mannar: [79.9044, 8.981],
  Vavuniya: [80.4971, 8.7514],
  Mullaitivu: [80.8142, 9.2671],
  Batticaloa: [81.6747, 7.731],
  Ampara: [81.682, 7.2975],
  Trincomalee: [81.2152, 8.5874],
  Kalmunai: [81.8167, 7.4167],
  Kurunegala: [80.3623, 7.4863],
  Puttalam: [79.8283, 8.0362],
  Anuradhapura: [80.4037, 8.3114],
  Polonnaruwa: [81.0188, 7.9403],
  Badulla: [81.055, 6.9934],
  Monaragala: [81.3507, 6.8728],
  Ratnapura: [80.3992, 6.6828],
  Kegalle: [80.3464, 7.2513],
};

export default defineSource({
  id: "sri-lanka-dengue",
  name: "Dengue cases, Sri Lanka",
  repo: "dhananjaya-hbc/lanka-data-tracker",
  category: "society",
  theme: "health",
  description: "Dengue cases reported in a Sri Lankan health district in the latest reported week.",
  unit: "cases per week",
  color: "#9bf03a",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/dengue.csv")));
    if (!rows.length || !("district" in rows[0]) || !("week_end" in rows[0]))
      throw new Error("dengue.csv: unexpected columns");
    // ISO dates sort as strings; the newest week is the last one after sorting.
    const lastWeek = rows
      .map((r) => r.week_end)
      .sort()
      .at(-1);
    return compact(
      rows
        .filter((r) => r.week_end === lastWeek)
        .map((r) => {
          const c = DISTRICTS[r.district.trim()];
          const cases = num(r.cases);
          if (!c || cases === undefined) return undefined;
          return point(c[0], c[1], {
            title: `${r.district} district`,
            value: cases,
            label: `${cases} cases`,
            time: new Date(r.week_end).toISOString(),
            extra: {
              week: `${r.week_start} – ${r.week_end}`,
              cases_this_year: num(r.cumulative_cases) ?? null,
            },
          });
        }),
    );
  },
});
