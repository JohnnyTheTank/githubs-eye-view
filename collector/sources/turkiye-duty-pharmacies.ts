import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "turkiye-duty-pharmacies",
  name: "Pharmacies on night duty in Türkiye",
  repo: "dogaozdemir/nobetci-eczane-veri",
  category: "society",
  theme: "health",
  description: "A pharmacy in Türkiye that is on duty tonight, when the others are closed.",
  color: "#ff3d68",
  license: "unspecified",
  async collect(ctx) {
    const provinces = await ctx.json<Record<string, Record<string, any[]>>>(
      ctx.raw(this.repo, "main", "public/data/pharmacies.json"),
    );
    const out = [];
    for (const [province, districts] of Object.entries(provinces)) {
      for (const list of Object.values(districts)) {
        for (const p of list) {
          const [lat, lon] = String(p.loc ?? "").split(",");
          // Türkiye's bounding box; a few upstream pins are swapped or empty.
          const la = Number(lat);
          const lo = Number(lon);
          if (!(la > 35.5 && la < 42.5 && lo > 25.5 && lo < 45)) continue;
          out.push(
            point(lo, la, {
              title: p.name,
              extra: {
                province: province.charAt(0).toLocaleUpperCase("tr") + province.slice(1),
                district: p.dist ?? null,
                address: p.address ?? null,
              },
            }),
          );
        }
      }
    }
    if (out.length < 200) throw new Error(`pharmacies.json: only ${out.length} pharmacies`);
    return compact(out);
  },
});
