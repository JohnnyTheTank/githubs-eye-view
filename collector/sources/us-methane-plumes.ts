import { compact, defineSource, num, point } from "../lib/define.ts";

/** Operators can be private persons ("SMITH, JOHN"), so only names with a company word are shown (ADR 0008). */
const COMPANY =
  /\b(INC|LLC|L\.?L\.?C|LP|L\.P|LTD|CO|CORP|CORPORATION|COMPANY|OPERATING|ENERGY|PETROLEUM|RESOURCES|PIPELINE|OIL|GAS)\b/i;

export default defineSource({
  id: "us-methane-plumes",
  name: "Methane plumes over US oil and gas fields",
  repo: "data-desk-eco/nom-de-plume",
  category: "nature",
  theme: "environment",
  description:
    "A methane plume over an oil and gas field in the southern US that the Tanager-1 satellite saw in the past year. The operator is only the most likely one nearby.",
  unit: "kg of methane per hour",
  color: "#c6ff4d",
  license: "Carbon Mapper, non-commercial use with attribution, share-alike (Source: Carbon Mapper); repo unspecified",
  cadence: "monthly",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/plumes.json"));
    if (!Array.isArray(rows) || !rows[0]?.id) throw new Error("plumes.json: unexpected format");
    return compact(
      rows.map((r) => {
        const rate = num(r.rate_kg_hr);
        const day = String(r.datetime ?? "").slice(0, 10);
        return point(r.longitude, r.latitude, {
          title: `Methane plume of ${day}`,
          value: rate === undefined ? undefined : Math.round(rate),
          label: rate === undefined ? undefined : `${Math.round(rate).toLocaleString("en-US")} kg per hour`,
          time: r.datetime ? `${String(r.datetime).replace(" ", "T")}Z` : undefined,
          key: r.id,
          extra: {
            nearest_facility: r.nearest_facility_type || null,
            likely_operator: COMPANY.test(r.operator ?? "") ? r.operator : null,
            match_confidence_pct: num(r.confidence_score) ?? null,
          },
        });
      }),
    );
  },
});
