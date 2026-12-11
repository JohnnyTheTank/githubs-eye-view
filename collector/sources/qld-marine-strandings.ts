import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "qld-marine-strandings",
  name: "Queensland marine animal strandings",
  repo: "stickland-ehp/scrape-qld-marine-strandings",
  category: "nature",
  theme: "wildlife",
  description: "A stranded sea turtle, dugong, dolphin or whale reported on the Queensland coast in recent months.",
  unit: "animals",
  color: "#2ee6c9",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "marine-strandings.json"));
    if (!Array.isArray(fc?.features)) throw new Error("marine-strandings.json: not a FeatureCollection");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [];
        const animal = p.animal_common_name || p.animal_other || p.animal_family || "Marine animal";
        const n = typeof p.group_size === "number" && p.group_size > 0 ? p.group_size : 1;
        return point(lon, lat, {
          title: `${animal} stranding`,
          value: n,
          label: p.publicstatus ? `${p.publicstatus}${n > 1 ? ` (${n})` : ""}` : `${n}`,
          time: typeof p.reporttime === "number" ? new Date(p.reporttime).toISOString() : undefined,
          extra: pick(p, ["publicstatus", "maturity", "sex", "lga", "cause_of_stranding", "injury_desc", "cause"]),
        });
      }),
    );
  },
});
