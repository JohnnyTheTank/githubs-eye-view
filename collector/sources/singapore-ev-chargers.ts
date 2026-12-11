import { compact, defineSource, num, point } from "../lib/define.ts";

/**
 * live-ev.json has one row per site: [carparkId | null, name, lat, lng, groups], and one group per kind of charger:
 * [plug, kW, dc (1|0), price | null, unit, total, free, out, operator, levels] (see src/sources/ev.js in the repo).
 */
type Group = [string, number | null, number, number | null, string, number, number, number, string, string];
type Site = [string | null, string, number, number, Group[]];

export default defineSource({
  id: "singapore-ev-chargers",
  name: "Singapore EV chargers (live)",
  repo: "KCJJ0203/carpark-sg",
  category: "infrastructure",
  theme: "energy",
  description: "A public EV charging site in Singapore with how many of its connectors are free right now.",
  unit: "free connectors",
  color: "#7cff6b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ at: string; sites: Site[] }>(ctx.raw(this.repo, "main", "data/live-ev.json"));
    if (!Array.isArray(d.sites)) throw new Error("live-ev.json: no sites array");
    return compact(
      d.sites.map(([carparkId, name, lat, lng, groups]) => {
        let total = 0;
        let free = 0;
        let out = 0;
        let maxKw = 0;
        const operators = new Set<string>();
        const plugs = new Set<string>();
        for (const g of groups ?? []) {
          total += num(g[5]) ?? 0;
          free += num(g[6]) ?? 0;
          out += num(g[7]) ?? 0;
          maxKw = Math.max(maxKw, num(g[1]) ?? 0);
          if (g[8]) operators.add(g[8]);
          if (g[0]) plugs.add(g[0]);
        }
        return point(lng, lat, {
          // Upstream renames and nudges its sites. Without a car park number, who runs how many connectors within
          // about 100 m says which site it is.
          key: carparkId ?? [[...operators].sort().join(), total, lat.toFixed(3), lng.toFixed(3)].join("|"),
          title: name || "EV charging site",
          value: free,
          label: `${free} of ${total} free`,
          time: d.at,
          extra: {
            connectors: total,
            free,
            out_of_service: out,
            max_kW: maxKw || null,
            plugs: [...plugs].join(", ") || null,
            operator: [...operators].join(", ") || null,
          },
        });
      }),
    );
  },
});
