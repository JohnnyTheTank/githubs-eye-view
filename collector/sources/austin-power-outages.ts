import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "austin-power-outages",
  name: "Power cuts in Austin",
  repo: "ntdef/austin-energy-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A current power cut on the network of Austin Energy.",
  unit: "customers affected",
  color: "#fff04d",
  license: "MIT",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "master", "outages.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("outages.geojson: no features");
    return compact(
      (fc.features as any[]).map((f) => {
        const d = f.properties?.desc ?? {};
        const customers = num(d.cust_a?.val);
        return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
          title: "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: d.start_time ?? undefined,
          extra: { cause: d.cause?.["EN-US"] ?? null, estimated_restoration: d.etr ?? null },
        });
      }),
    );
  },
});
