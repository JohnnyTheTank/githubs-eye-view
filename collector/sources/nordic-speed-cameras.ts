import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "nordic-speed-cameras",
  name: "Speed cameras in Sweden and Norway",
  repo: "perohman/fartkamera-data",
  category: "transport",
  theme: "transit",
  description: "A fixed road speed camera registered by the Swedish or Norwegian road authority.",
  color: "#ffd23f",
  license: "unspecified",
  async collect(ctx) {
    const lists = await Promise.all(
      [
        ["Sweden", "docs/cameras.json"],
        ["Norway", "docs/cameras_no.json"],
      ].map(async ([country, path]) => ({ country, d: await ctx.json(ctx.raw(this.repo, "main", path)) })),
    );
    return compact(
      lists.flatMap(({ country, d }) =>
        d.cameras.map((c: any) =>
          point(c.longitude, c.latitude, {
            title: c.name || `Speed camera, ${country}`,
            time: d.updated,
            extra: { country, source: d.source, facing_degrees: c.bearing ?? null },
          }),
        ),
      ),
    );
  },
});
