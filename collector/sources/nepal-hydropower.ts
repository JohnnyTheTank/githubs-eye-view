import { compact, defineSource, num, point } from "../lib/define.ts";

/** Registry categories that are running or licensed to be built; surveys, applications and cancellations are left out. */
const STATUS: Record<string, string> = {
  operating_record: "operating",
  generation_license: "licensed to build",
};

export default defineSource({
  id: "nepal-hydropower",
  name: "Hydropower projects in Nepal",
  repo: "abinashkarki/NepalHydroAndEnergy",
  category: "infrastructure",
  theme: "energy",
  description: "A hydropower plant in Nepal that is generating or holds a licence to be built.",
  unit: "MW",
  color: "#22d3ee",
  license: "MIT",
  async collect(ctx) {
    const fc = await ctx.json(
      ctx.raw(this.repo, "main", "data/processed/maps/hydropower_project_display_points.geojson"),
    );
    if (!Array.isArray(fc.features) || !fc.features.length) throw new Error("hydropower points: no features");
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties;
        const status = STATUS[p.doed_primary_category];
        if (!status) return undefined;
        const mw = num(p.capacity_mw);
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: p.project,
          value: mw === undefined ? undefined : Math.round(mw * 10) / 10,
          label: mw === undefined ? status : `${Math.round(mw * 10) / 10} MW, ${status}`,
          extra: {
            status,
            river: p.river ?? null,
            district: p.district ?? null,
            registry_date: p.doed_source_updated_on ?? null,
            location: p.precision_label ?? null,
          },
        });
      }),
    );
  },
});
