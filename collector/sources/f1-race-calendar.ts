import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "f1-race-calendar",
  name: "Formula 1 race calendar",
  repo: "sportstimes/f1",
  category: "society",
  theme: "culture",
  description: "The circuit of each upcoming Formula 1 Grand Prix.",
  color: "#ff1801",
  license: "MIT",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const races: any[] = [];
    for (const y of [year, year + 1]) {
      try {
        races.push(...(await ctx.json(ctx.raw(this.repo, "main", `_db/f1/${y}.json`))).races);
      } catch (e) {
        // Next year's file only appears late in the season.
        if (y === year) throw e;
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    return compact(
      races.map((r) => {
        const gp: string | undefined = r.sessions?.gp ?? r.sessions?.feature;
        if (!gp || gp < today) return undefined;
        return point(r.longitude, r.latitude, {
          title: `${r.name} Grand Prix`,
          label: gp.slice(0, 10),
          time: gp,
          extra: { circuit_town: r.location, round: r.round, season: Number(gp.slice(0, 4)) },
        });
      }),
    );
  },
});
