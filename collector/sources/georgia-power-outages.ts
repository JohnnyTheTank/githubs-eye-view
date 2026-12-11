import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "georgia-power-outages",
  name: "Power cuts in Georgia (US)",
  repo: "gwgfree/georgia-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A power cut that a utility in the US state of Georgia shows on its outage map.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    // One file per day with every cut seen on it.
    const newest = (await ctx.listDir(this.repo, "main", "data")).filter((f) => f.name.endsWith(".json")).at(-1);
    if (!newest) throw new Error("data: no daily files");
    if (Date.parse(newest.name.slice(0, 10)) < Date.now() - 3 * 86_400_000) return [];
    const day = await ctx.json<Record<string, any>>(ctx.raw(this.repo, "main", newest.path));
    // Three decimals (about 100 m), so that a small cut does not point at a house.
    const round = (v: number) => Math.round(v * 1000) / 1000;
    return compact(
      Object.values(day).map((o) => {
        if (o.status !== "Active" || o.resolvedAt) return undefined;
        const customers = num(o.customers);
        return point(round(o.lon), round(o.lat), {
          title: o.county ? `Power cut, ${o.county}` : "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: o.startDate,
          key: o.id,
          extra: { utility: o.utility ?? null, cause: o.cause ?? null },
        });
      }),
    );
  },
});
