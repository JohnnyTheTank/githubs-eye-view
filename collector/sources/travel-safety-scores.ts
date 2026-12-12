import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "travel-safety-scores",
  name: "Travel safety score",
  repo: "RiccardoDominici/IsItSafeToTravel",
  category: "society",
  theme: "security",
  description:
    "A country's travel safety score from 1 (dangerous) to 10 (safe), combining conflict, crime, health, governance and official advisories.",
  unit: "score 1–10 (10 = safest)",
  color: "#00d084",
  license: "CC BY-NC 4.0, credit: IsItSafeToTravel.org; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "master", "data/scores/latest.json"));
    if (!Array.isArray(d?.countries)) throw new Error("latest.json: no countries array");
    return compact(
      d.countries.map((c: any) => {
        if (typeof c.score !== "number") return undefined;
        const g = ctx.gaz.country(c.iso3);
        if (!g) return undefined;
        const score = Math.round(c.score * 10) / 10;
        const pillars: Record<string, number> = {};
        for (const p of c.pillars ?? []) {
          if (typeof p.score === "number") pillars[`${p.name}_safety`] = Math.round(p.score * 100) / 100;
        }
        return point(g.lon, g.lat, {
          title: c.name?.en ?? g.name,
          value: score,
          label: `${score}/10`,
          time: c.lastUpdated ?? d.generatedAt,
          extra: {
            us_advisory: c.advisories?.us?.text ?? null,
            uk_advisory: c.advisories?.uk?.text ?? null,
            ...pillars,
          },
        });
      }),
    );
  },
});
