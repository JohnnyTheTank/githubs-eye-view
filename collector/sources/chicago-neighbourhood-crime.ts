import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

export default defineSource({
  id: "chicago-neighbourhood-crime",
  name: "Reported crime by Chicago neighbourhood",
  repo: "abcotvdata/safetytracker_chicago",
  category: "society",
  theme: "security",
  description:
    "Crimes reported to police in one of Chicago's 77 community areas in the past 12 months, per 100,000 residents.",
  unit: "reports per 100,000 residents per year",
  color: "#ff6f91",
  license: "unspecified",
  async collect(ctx) {
    const raw = (path: string) => ctx.raw(this.repo, "main", path);
    const months = parseCsv(await ctx.text(raw("data/output/monthly/citywide_category_monthly.csv")), ",");
    const newest =
      months
        .map((r) => r.month)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(newest) < 75 * 86_400_000)) throw new Error(`stale: newest month ${newest}`);

    const rows = parseCsv(await ctx.text(raw("data/output/areas/area_type.csv")), ",");
    const areas = new Map<number, { name: string; population: number; counts: Record<string, number> }>();
    for (const r of rows) {
      const id = num(r.community_area);
      const count = num(r.last12mos);
      const population = num(r.population);
      if (id === undefined || count === undefined || !population) continue;
      const area = areas.get(id) ?? { name: r.community, population, counts: {} };
      area.counts[r.type] = count;
      areas.set(id, area);
    }
    if (areas.size < 70) throw new Error(`area_type.csv: only ${areas.size} community areas`);

    const outlines = await ctx.json(raw("data/source/geo/chicago_community_areas.geojson"));
    return compact(
      (outlines.features as any[]).map((f) => {
        const area = areas.get(Number(f.properties.area_numbe));
        if (!area) return undefined;
        const polygons: [number, number][][][] =
          f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
        const ring = polygons.map((p) => p[0]).sort((a, b) => b.length - a.length)[0];
        const [lon, lat] = ringCentroid(ring);
        const total = Object.values(area.counts).reduce((a, b) => a + b, 0);
        const rate = Math.round((total / area.population) * 100_000);
        return point(Math.round(lon * 10_000) / 10_000, Math.round(lat * 10_000) / 10_000, {
          title: `${area.name}, Chicago`,
          value: rate,
          label: `${total} reports`,
          time: `${newest}T00:00:00Z`,
          extra: {
            reports_12_months: total,
            against_people: area.counts.People ?? null,
            property: area.counts.Property ?? null,
            against_society: area.counts.Society ?? null,
            residents: area.population,
          },
        });
      }),
    );
  },
});
