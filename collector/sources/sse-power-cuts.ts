import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "sse-power-cuts",
  name: "Power cuts in southern England and northern Scotland (SSEN)",
  repo: "robintw/sse_powercuts",
  category: "infrastructure",
  theme: "energy",
  description: "A current power cut on the network of SSEN Distribution.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "master", "outages.json"));
    if (!Array.isArray(d.Faults)) throw new Error("outages.json: no Faults");
    return compact(
      (d.Faults as any[]).map((f) => {
        if (f.resolved) return undefined;
        const customers = num(f.affectedCustomerCount);
        return point(f.longitude, f.latitude, {
          title: "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: f.loggedAt,
          key: f.UUID ?? f.reference,
          extra: { estimated_restoration: f.estimatedRestoration ?? null },
        });
      }),
    );
  },
});
