import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "taiwan-childcare-centres",
  name: "Infant daycare centres in Taiwan",
  repo: "kiang/ncwisweb.sfaa.gov.tw",
  category: "society",
  theme: "culture",
  description: "A licensed daycare centre for babies and toddlers in Taiwan and how many children it may take.",
  unit: "places",
  color: "#ffafcc",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "master", "docs/babycare.json"));
    if (!Array.isArray(fc?.features) || fc.features.length < 1000) throw new Error("babycare.json: unexpected shape");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties;
        if (!p.is_active) return undefined;
        const places = num(p.capacity) || undefined;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: p.name,
          value: places,
          label: places ? `${places} places` : undefined,
          extra: { district: p.city || null },
        });
      }),
    );
  },
});
