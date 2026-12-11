import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "uk-visa-sponsor-jobs",
  name: "UK jobs at visa sponsors",
  repo: "urbanodx/uk-visa-sponsors-hiring",
  category: "society",
  theme: "economy",
  description: "Open UK roles at employers licensed to sponsor work visas, counted by the employer's registered town.",
  unit: "open roles",
  color: "#ff66d9",
  license: "unspecified",
  async collect(ctx) {
    // The default branch of this repository is called "pro".
    const d = await ctx.json(ctx.raw(this.repo, "pro", "data/sponsors.json"));
    if (!Array.isArray(d.sponsors)) throw new Error("sponsors.json: no sponsors");
    if (!(Date.now() - Date.parse(d.updated_at) < 14 * 86_400_000)) throw new Error("sponsors.json is stale");
    const towns = new Map<string, { roles: number; employers: { name: string; roles: number }[] }>();
    for (const s of d.sponsors) {
      if (!s.town) continue;
      const t = towns.get(s.town) ?? { roles: 0, employers: [] };
      t.roles += s.open_uk_roles;
      t.employers.push({ name: s.name, roles: s.open_uk_roles });
      towns.set(s.town, t);
    }
    return compact(
      [...towns].map(([town, t]) => {
        const c = ctx.gaz.city(town, "GB");
        if (!c) return undefined;
        t.employers.sort((a, b) => b.roles - a.roles);
        return point(c.lon, c.lat, {
          title: `Visa-sponsoring employers in ${town}`,
          value: t.roles,
          label: `${t.roles} open roles`,
          time: d.updated_at,
          url: d.source_url,
          extra: {
            employers: t.employers.length,
            largest: t.employers
              .slice(0, 3)
              .map((e) => `${e.name} (${e.roles})`)
              .join(", "),
          },
        });
      }),
    );
  },
});
