import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "cdc-travel-health-notices",
  name: "CDC travel health notices",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "health",
  description: "Countries with a current disease notice for travellers from the US CDC.",
  unit: "highest notice level 1–4",
  color: "#06d6a0",
  license:
    "US public domain, Source: CDC (wwwnc.cdc.gov/travel/notices, free of charge; no endorsement); code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/cdc.json"));
    const notices = Object.values<any>(d?.notices ?? {});
    if (notices.length === 0) throw new Error("cdc.json: no notices");
    const byCountry = new Map<string, any[]>();
    for (const n of notices) {
      // Worldwide notices (global measles, global dengue) would put a dot on every country.
      if ((n.countries?.length ?? 0) > 40) continue;
      for (const iso of n.countries ?? []) byCountry.set(iso, [...(byCountry.get(iso) ?? []), n]);
    }
    return compact(
      [...byCountry.entries()].map(([iso, list]) => {
        const c = ctx.gaz.country(iso);
        if (!c) return undefined;
        list.sort((a, b) => b.level - a.level || String(b.date).localeCompare(String(a.date)));
        const top = list[0];
        return point(c.lon, c.lat, {
          title: c.name,
          value: top.level,
          label: top.disease_place,
          time: top.date,
          url: top.link,
          extra: {
            notices: list.length,
            diseases: [...new Set(list.map((n) => String(n.disease_place).replace(/ in .*$/, "")))]
              .join(", ")
              .slice(0, 197),
            advice: top.level_text,
          },
        });
      }),
    );
  },
});
