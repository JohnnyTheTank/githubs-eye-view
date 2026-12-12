import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Population per location, from the CDC's RSV forecast hub. */
const LOCATIONS_REPO = "CDCgov/rsv-forecast-hub";

export default defineSource({
  id: "us-rsv-hospital-admissions",
  name: "US RSV hospital admissions",
  repo: "CDCgov/cfa-forecast-hub-reports",
  category: "society",
  theme: "health",
  description: "Weekly new hospital admissions for RSV (a respiratory virus) in each US state.",
  unit: "admissions per 100,000 per week",
  color: "#ff9e7a",
  license: "US public domain, CC0-1.0 worldwide, source: CDC; code Apache-2.0",
  async collect(ctx) {
    // One folder per reporting Saturday; try the newest possible first (none are written in summer).
    const saturday = new Date();
    saturday.setUTCDate(saturday.getUTCDate() + ((6 - saturday.getUTCDay() + 7) % 7));
    let text = "";
    for (let weeksBack = 0; weeksBack < 4 && !text; weeksBack++) {
      const day = new Date(saturday.getTime() - weeksBack * 7 * 86_400_000).toISOString().slice(0, 10);
      const path = `weekly-summaries/rsv-forecast-hub/${day}/${day}_rsv_target_data.csv`;
      try {
        text = await ctx.text(ctx.raw(this.repo, "main", path));
      } catch (e) {
        if ((e as { status?: number }).status !== 404) throw e;
      }
    }
    if (!text) throw new Error("no weekly RSV file in the last four weeks");

    const rows = parseCsv(text, ",").filter((r) => r.target === "wk inc rsv hosp");
    const newest =
      rows
        .map((r) => r.week_ending_date)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(newest) < 28 * 86_400_000)) throw new Error(`stale: newest week ${newest}`);

    const locations = parseCsv(await ctx.text(ctx.raw(LOCATIONS_REPO, "main", "auxiliary-data/locations.csv")), ",");
    const population = new Map(locations.map((l) => [l.location, num(l.population)]));

    return compact(
      rows
        .filter((r) => r.week_ending_date === newest)
        .map((r) => {
          const state = ctx.gaz.usState(r.location);
          const admissions = num(r.value);
          const people = population.get(r.location);
          if (!state || admissions === undefined || !people) return undefined;
          return point(state.lon, state.lat, {
            title: state.name,
            value: Math.round((admissions / people) * 1e7) / 100,
            label: `${admissions} admissions`,
            time: newest,
            extra: { admissions },
          });
        }),
    );
  },
});
