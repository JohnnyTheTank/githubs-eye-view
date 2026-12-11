import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "chile-earthquakes",
  name: "Earthquakes (Chile)",
  repo: "rormenom/sismos-chile",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake in and around Chile during the past week, merged from the CSN, USGS, GFZ and EMSC catalogues.",
  unit: "magnitude",
  color: "#ff5e3a",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/sismos.json"));
    if (!Array.isArray(d?.eventos)) throw new Error("sismos.json has no eventos array");
    return compact(
      d.eventos.map((e: any) => {
        const agencies = Object.keys(e.agencias ?? {});
        const ref = e.agencias?.[e.ref] ?? e.agencias?.[agencies[0]];
        return point(e.lon, e.lat, {
          // "21 km al O de Patache" stays in Spanish; it is a place reference.
          title: e.lugar || "Earthquake",
          value: e.mag_max,
          label: `M${e.mag_max}`,
          time: e.tiempo,
          url: ref?.url ?? undefined,
          extra: { depth_km: e.prof ?? null, agencies: agencies.join(", "), magnitude_type: ref?.tipo ?? null },
        });
      }),
    );
  },
});
