import { compact, defineSource, num, point } from "../lib/define.ts";

/** Entergy writes the state as one letter. */
const STATE: Record<string, string> = { L: "Louisiana", A: "Arkansas", M: "Mississippi", T: "Texas" };

const title = (s: string) => s.toLowerCase().replace(/\b\p{L}/gu, (c) => c.toUpperCase());

export default defineSource({
  id: "entergy-outages",
  name: "Entergy outages by county",
  repo: "patricktrainer/entergy-outages",
  category: "infrastructure",
  theme: "energy",
  description:
    "A county or parish in Entergy's service area (US Gulf South) where customers are without power right now.",
  unit: "customers out",
  color: "#ff5fa2",
  license: "Apache-2.0",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "entergy_outages_county.json"));
    if (!Array.isArray(rows)) throw new Error("entergy_outages_county.json: expected an array");
    return compact(
      rows.map((r) => {
        const out = num(r.customersAffected) ?? 0;
        if (out <= 0) return undefined;
        const served = num(r.customersServed);
        return point(r.longitude, r.latitude, {
          title: `${title(String(r.county))}, ${STATE[r.state] ?? r.state}`,
          value: out,
          label: `${out.toLocaleString("en-US")} customer${out === 1 ? "" : "s"} out`,
          time: r.lastUpdatedTime ?? undefined,
          extra: {
            customers_served: served ?? null,
            percent_with_power: num(r.percentageWithPower) ?? null,
          },
        });
      }),
    );
  },
});
