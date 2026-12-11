import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "uk-food-banks",
  name: "UK food banks and their needs",
  repo: "givefood/data",
  category: "society",
  theme: "culture",
  description: "A food bank in the UK; bigger dots asked for more items in their latest shopping list on Give Food.",
  unit: "items needed",
  color: "#9be564",
  license: "unspecified",
  async collect(ctx) {
    const [fc, needs] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "foodbanks.geojson")),
      ctx.json<any[]>(ctx.raw(this.repo, "main", "needs.json")),
    ]);
    if (!Array.isArray(fc.features) || !Array.isArray(needs)) throw new Error("givefood: unexpected shape");
    // needs.json holds the most recent need lists; keep the newest per food bank.
    const latest = new Map<string, any>();
    for (const n of needs) {
      const slug = n.foodbank?.slug;
      if (!slug) continue;
      const prev = latest.get(slug);
      if (!prev || String(n.found) > String(prev.found)) latest.set(slug, n);
    }
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const need = latest.get(p.slug);
        const items: string[] = need?.needs
          ? String(need.needs)
              .split("\n")
              .map((s) => s.trim())
              .filter((s) => s && !/^nothing$/i.test(s))
          : [];
        const [lon, lat] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: p.full_name ?? p.name ?? "Food bank",
          value: items.length || undefined,
          label: need ? `${items.length} items needed` : undefined,
          time: need?.found ? new Date(`${need.found}Z`).toISOString() : undefined,
          url: p.url,
          extra: pick(
            {
              network: p.network,
              country: p.country,
              constituency: p.parliamentary_constituency,
              needs: items.length ? items.slice(0, 12).join(", ") : undefined,
              has_too_much: need?.excess ? String(need.excess).split("\n").join(", ") : undefined,
            },
            ["network", "country", "constituency", "needs", "has_too_much"],
          ),
        });
      }),
    );
  },
});
