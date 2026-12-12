import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-travel-advisories",
  name: "US travel advisory levels",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "security",
  description: "The US State Department's travel advice per country, from level 1 (normal) to 4 (do not travel).",
  unit: "advisory level 1–4",
  color: "#ffd23f",
  license: "US public domain, source: US Department of State; code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/advisories.json"));
    const list = Object.values<any>(d?.advisories ?? {});
    if (list.length === 0) throw new Error("advisories.json: no advisories");
    return compact(
      list.map((a) => {
        const c = ctx.gaz.country(a.iso) ?? ctx.gaz.country(a.name);
        if (!c) return undefined;
        return point(c.lon, c.lat, {
          title: a.name,
          value: a.level,
          label: `Level ${a.level}: ${a.level_text}`,
          time: a.updated,
          url: a.link,
          extra: { embassy_posture: a.posture?.state ?? null, posture_note: a.posture?.sentence ?? null },
        });
      }),
    );
  },
});
