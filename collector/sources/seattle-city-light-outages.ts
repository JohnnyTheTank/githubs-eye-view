import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "seattle-city-light-outages",
  name: "Power cuts in Seattle (City Light)",
  repo: "skyej944/scl-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A current power cut on the network of Seattle City Light.",
  unit: "customers affected",
  color: "#fff04d",
  license: "CC0-1.0",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "outages.json"));
    if (!Array.isArray(list)) throw new Error("outages.json: not an array");
    return compact(
      list.map((o) => {
        const customers = num(o.numPeople);
        return point(o.longitude, o.latitude, {
          title: o.city ? `Power cut, ${o.city}` : "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: o.startTime ? new Date(o.startTime).toISOString() : undefined,
          key: String(o.id),
          extra: {
            cause: o.cause ?? null,
            estimated_restoration: o.etrTime ? new Date(o.etrTime).toISOString() : null,
          },
        });
      }),
    );
  },
});
