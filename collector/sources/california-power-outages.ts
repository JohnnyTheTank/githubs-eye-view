import { compact, defineSource, point } from "../lib/define.ts";

const UTILITIES: Record<string, string> = {
  PGE: "Pacific Gas and Electric",
  SCE: "Southern California Edison",
  SDGE: "San Diego Gas & Electric",
  SMUD: "Sacramento Municipal Utility District",
};

export default defineSource({
  id: "california-power-outages",
  name: "California power outages",
  repo: "abcotvdata/power_outage_tracker",
  category: "infrastructure",
  theme: "energy",
  description: "A power outage reported by PG&E, Southern California Edison, SDG&E or SMUD, planned or not.",
  unit: "customers affected",
  color: "#ffcc33",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "power_outages.geojson"));
    if (!Array.isArray(d?.features)) throw new Error("power_outages.geojson: no features");
    const newest = Math.max(...d.features.map((f: any) => Number(f.properties?.StartDate) || 0));
    if (!(Date.now() - newest < 4 * 86_400_000)) throw new Error("power_outages.geojson is stale");
    const iso = (ms: unknown) => (typeof ms === "number" ? new Date(ms).toISOString() : null);
    return compact(
      d.features.map((f: any) => {
        const p = f.properties;
        const utility = UTILITIES[p.UtilityCompany] ?? p.UtilityCompany;
        const n = p.ImpactedCustomers > 0 ? (p.ImpactedCustomers as number) : undefined;
        const county = String(p.County ?? "")
          .toLowerCase()
          .replace(/\b\w/g, (c) => c.toUpperCase());
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: county ? `Power outage · ${county} County` : "Power outage",
          value: n,
          label: n === undefined ? undefined : `${n} customers`,
          time: iso(p.StartDate) ?? undefined,
          url: `https://github.com/${this.repo}`,
          extra: {
            utility,
            type: p.OutageType ?? null,
            cause: p.Cause ? String(p.Cause).slice(0, 200) : null,
            estimated_restore: iso(p.EstimatedRestoreDate),
          },
        });
      }),
    );
  },
});
