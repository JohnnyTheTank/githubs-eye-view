import { compact, defineSource, point } from "../lib/define.ts";

const SEVERITY: Record<string, number> = {
  operational: 1,
  under_maintenance: 2,
  degraded_performance: 3,
  partial_outage: 4,
  major_outage: 5,
};

export default defineSource({
  id: "cloudflare-pops",
  name: "Cloudflare data centre status",
  repo: "outages/cloudflare-outages",
  category: "infrastructure",
  theme: "internet",
  description: "Status of every Cloudflare point of presence; bigger dots mean maintenance or an outage.",
  unit: "1 = operational … 5 = major outage",
  color: "#f6821f",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "cloudflare_summary.json"));
    return compact(
      d.components
        .filter((c: any) => !c.group)
        .map((c: any) => {
          // "Amsterdam, Netherlands - (AMS)"
          const iata = /\(([A-Z]{3})\)\s*$/.exec(c.name)?.[1];
          const ap = ctx.gaz.airport(iata);
          if (!ap) return undefined;
          return point(ap.lon, ap.lat, {
            title: c.name,
            value: SEVERITY[c.status] ?? 1,
            label: c.status.replace(/_/g, " "),
            time: c.updated_at,
          });
        }),
    );
  },
});
