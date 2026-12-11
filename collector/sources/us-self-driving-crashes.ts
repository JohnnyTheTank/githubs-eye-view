import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-self-driving-crashes",
  name: "Self-driving and driver-assist crashes (US)",
  repo: "datasets/automated-vehicle-crashes",
  category: "transport",
  theme: "transit",
  description:
    "Crashes that carmakers reported to the US regulator NHTSA for automated or driver-assist systems in one state in the past 12 reported months.",
  unit: "crashes in 12 months",
  color: "#66d9e8",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/sgo-crash-reports.csv")), ",");
    const newest =
      rows
        .map((r) => r.incident_month)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(`${newest}-01`) < 120 * 86_400_000)) throw new Error(`stale: newest ${newest}`);
    const [year, month] = newest.split("-").map(Number);
    const from = new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 7);

    // Several companies may report the same crash: count each incident once.
    const states = new Map<string, Map<string, string>>();
    for (const r of rows) {
      if (r.incident_month < from || !r.state) continue;
      const incidents = states.get(r.state) ?? new Map<string, string>();
      const id = r.same_incident_id || r.report_id;
      if (incidents.get(id) !== "ads") incidents.set(id, r.system);
      states.set(r.state, incidents);
    }

    return compact(
      [...states].map(([code, incidents]) => {
        const state = ctx.gaz.usState(code);
        if (!state) return undefined;
        const systems = [...incidents.values()];
        return point(state.lon, state.lat, {
          title: state.name,
          value: incidents.size,
          label: `${incidents.size} crashes`,
          time: `${newest}-01T00:00:00Z`,
          url: "https://www.nhtsa.gov/laws-regulations/standing-general-order-crash-reporting",
          extra: {
            period: `${from} to ${newest}`,
            self_driving: systems.filter((s) => s === "ads").length,
            driver_assist: systems.filter((s) => s === "l2_adas").length,
          },
        });
      }),
    );
  },
});
