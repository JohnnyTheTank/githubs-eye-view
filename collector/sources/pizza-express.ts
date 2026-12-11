import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "pizza-express",
  name: "PizzaExpress restaurants",
  repo: "yayadrian/pizza-express-locations",
  category: "society",
  theme: "culture",
  description: "An open PizzaExpress restaurant in the UK.",
  color: "#4ea8de",
  license: "MIT",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "pe-locations.json"), { maxBytes: 60_000_000 });
    if (!Array.isArray(list)) throw new Error("pe-locations.json: not an array");
    return compact(
      list.map((r: any) => {
        if (r.closed) return undefined;
        const c = r.yextDisplayCoordinate ?? r.displayCoordinate ?? r.geocodedCoordinate;
        if (!c) return undefined;
        return point(c.longitude, c.latitude, {
          title: `PizzaExpress ${r.c_displayName ?? r.address?.city ?? ""}`.trim(),
          label: r.address?.city,
          url: r.websiteUrl?.url,
          extra: {
            address: [r.address?.line1, r.address?.city, r.address?.postalCode].filter(Boolean).join(", ") || null,
            region: r.address?.region ?? null,
          },
        });
      }),
    );
  },
});
