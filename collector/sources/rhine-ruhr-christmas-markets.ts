import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "rhine-ruhr-christmas-markets",
  name: "Christmas markets in Cologne and Dortmund",
  repo: "andreitere/cologne-christmas-markets",
  category: "society",
  theme: "culture",
  description: "A Christmas market in Cologne or Dortmund this Advent season.",
  color: "#f4a261",
  license: "unspecified",
  async collect(ctx) {
    // The lists carry only the season's year, so the layer is shown from mid-November to the end of December.
    const now = new Date();
    const files = await Promise.all(
      [
        ["Cologne", "cologne-markets.json"],
        ["Dortmund", "dortmund-markets.json"],
      ].map(async ([city, file]) => ({ city, d: await ctx.json(ctx.raw(this.repo, "main", file)) })),
    );
    return files.flatMap(({ city, d }) => {
      if (!Array.isArray(d?.markets) || typeof d.season !== "number") throw new Error(`${city}: unexpected shape`);
      if (d.season !== now.getUTCFullYear() || now.getUTCMonth() < 10) return [];
      if (now.getUTCMonth() === 10 && now.getUTCDate() < 15) return [];
      return compact(
        (d.markets as any[]).map((m) =>
          point(m.coordinates?.[1], m.coordinates?.[0], {
            title: m.name,
            label: `${city} ${d.season}`,
            extra: { address: m.address ?? null },
          }),
        ),
      );
    });
  },
});
