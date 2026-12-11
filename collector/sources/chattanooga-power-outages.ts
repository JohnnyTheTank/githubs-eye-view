import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "chattanooga-power-outages",
  name: "Power cuts around Chattanooga (EPB)",
  repo: "officeofperformancemanagement/public-epb-data",
  category: "infrastructure",
  theme: "energy",
  description: "A current power cut on the network of EPB, the Chattanooga utility.",
  unit: "customers affected",
  color: "#fff04d",
  license: "CC0-1.0",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "outages.csv"));
    if (!text.startsWith("crew_qty,")) throw new Error("unexpected outages.csv header");
    return compact(
      parseCsv(text, ",").map((r) => {
        const customers = num(r.customer_qty);
        return point(r.longitude, r.latitude, {
          title: "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          extra: {
            status: r.incident_status?.toLowerCase().replace(/_/g, " ") ?? null,
            crews: num(r.crew_qty) ?? null,
          },
        });
      }),
    );
  },
});
