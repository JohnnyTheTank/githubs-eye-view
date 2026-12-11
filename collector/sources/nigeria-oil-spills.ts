import { compact, defineSource, num, point } from "../lib/define.ts";

const CONTAMINANTS: Record<string, string> = {
  cr: "Crude oil",
  co: "Condensate",
  re: "Refined product",
  ch: "Chemical",
  ga: "Gas",
};
const CAUSES: Record<string, string> = {
  cor: "corrosion",
  sab: "sabotage or theft",
  eqf: "equipment failure",
  ome: "operating or maintenance error",
  mys: "unexplained",
  ytd: "not yet determined",
};
const DAYS = 150;

export default defineSource({
  id: "nigeria-oil-spills",
  name: "Oil spills in Nigeria",
  repo: "Dairus01/spillflare",
  category: "nature",
  theme: "environment",
  description: "An oil spill that Nigeria's spill response agency recorded in the past five months.",
  unit: "barrels",
  color: "#d1a054",
  license: "unspecified",
  async collect(ctx) {
    const rows: any[] = await ctx.json(ctx.raw(this.repo, "main", "data/snapshots/spillsPrimary.json"));
    if (!Array.isArray(rows)) throw new Error("spillsPrimary.json: not an array");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const seen = new Set<string>();
    return compact(
      rows.map((r) => {
        const date = String(r.incidentdate ?? "");
        if (date < since || date > today || r.status === "invalid") return undefined;
        const key = r.incidentnumber ? `${r.company}|${r.incidentnumber}` : r.id;
        if (seen.has(key)) return undefined;
        const lat = num(r.latitude);
        const lon = num(r.longitude);
        // Nigeria and its offshore blocks; anything else is a typing error.
        if (lat === undefined || lon === undefined || lat < 3 || lat > 14 || lon < 2.5 || lon > 15) return undefined;
        seen.add(key);
        const what = CONTAMINANTS[r.contaminant] ?? "Oil";
        const barrels = num(r.estimatedquantity);
        const cause = CAUSES[r.cause];
        return point(lon, lat, {
          title: `${what} spill${r.lga ? ` in ${r.lga}` : ""}`,
          value: barrels,
          label: barrels === undefined ? (cause ?? "volume unknown") : `${barrels} barrels`,
          time: date,
          extra: {
            operator: r.company ?? null,
            cause: cause ?? null,
            state: r.statesaffected ?? null,
            source: "NOSDRA Nigerian Oil Spill Monitor",
          },
        });
      }),
    );
  },
});
