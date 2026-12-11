import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "new-york-power-outages",
  name: "Power cuts in New York City (Con Edison)",
  repo: "danish0305/sce-outage-tracker",
  category: "infrastructure",
  theme: "energy",
  description: "A power cut on Con Edison's outage map in New York City and Westchester, at the latest reading.",
  unit: "customers affected",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "coned/coned_outages_latest.csv"));
    if (!text.startsWith("utility,")) throw new Error("unexpected coned_outages_latest.csv header");
    const cutoff = Date.now() - 2 * 86_400_000;
    // Three decimals (about 100 m), so that a single-customer cut does not point at a house.
    const round = (v: string | undefined) => {
      const n = num(v);
      return n === undefined ? undefined : Math.round(n * 1000) / 1000;
    };
    return compact(
      parseCsv(text, ",").map((r) => {
        if (!(Date.parse(r.retrieved_utc) >= cutoff)) return undefined;
        const customers = num(r.customers_out);
        const lon = round(r.longitude);
        const lat = round(r.latitude);
        return point(lon, lat, {
          title: r.reported_problem || "Power cut",
          value: customers,
          label: customers !== undefined ? `${customers} customer${customers === 1 ? "" : "s"}` : undefined,
          time: r.publish_utc || r.retrieved_utc,
          key: `${lat},${lon}`,
          extra: { estimated_restoration: r.etr_utc || null },
        });
      }),
    );
  },
});
