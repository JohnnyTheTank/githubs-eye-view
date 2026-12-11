import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "french-nuclear-reactors",
  name: "French nuclear plant output",
  repo: "jms-drn/euro_power_intel",
  category: "infrastructure",
  theme: "energy",
  description:
    "Electricity a French nuclear power plant is generating right now and how many reactors are running (RTE).",
  unit: "MW",
  color: "#b8f2e6",
  license: "unspecified",
  async collect(ctx) {
    const live = await ctx.json(ctx.raw(this.repo, "main", "data/nuclear/live.json"));
    const fleet = await ctx.json(ctx.raw(this.repo, "main", "data/nuclear/fleet.json"));
    if (!Array.isArray(live?.units) || !Array.isArray(fleet?.reactors)) throw new Error("nuclear: unexpected format");
    if (!(Date.now() - Date.parse(live.unit_output_updated_utc) < 3 * 86_400_000))
      throw new Error("nuclear/live.json is stale");
    const sites = new Map<string, any[]>();
    for (const u of live.units) sites.set(u.site, [...(sites.get(u.site) ?? []), u]);
    return compact(
      [...sites].map(([site, units]) => {
        const at = fleet.reactors.find((r: any) => r.site === site);
        const outputs = units.map((u) => num(u.output_mw)).filter((n) => n !== undefined);
        if (!at || !outputs.length) return undefined;
        const sum = (key: string) => units.reduce((a, u) => a + (num(u[key]) ?? 0), 0);
        // A stopped reactor draws a little power itself, which shows as negative output.
        const mw = Math.max(0, Math.round(outputs.reduce((a, b) => a + b, 0)));
        const running = units.filter((u) => u.state !== "offline").length;
        return point(at.lon, at.lat, {
          title: `${site} nuclear power plant`,
          value: mw,
          label: `${mw} MW, ${running}/${units.length} reactors`,
          time: units[0].output_hour_utc,
          url: "https://www.services-rte.com/en/view-data-published-by-rte.html",
          extra: {
            reactors: units.length,
            reactors_available: running,
            available_mw: sum("available_mw"),
            installed_mw: sum("mw"),
            unplanned_outage_mw: sum("unplanned_off_mw"),
          },
        });
      }),
    );
  },
});
