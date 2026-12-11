import { parseCsv, tailCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { GERMAN_STATES } from "./_rki.ts";

export default defineSource({
  id: "germany-covid-cases",
  name: "COVID-19 cases in Germany",
  repo: "robert-koch-institut/COVID-19_7-Tage-Inzidenz_in_Deutschland",
  category: "society",
  theme: "health",
  description: "COVID-19 cases notified in a German state over the last seven days, per 100,000 people.",
  unit: "cases per 100,000",
  color: "#e0aaff",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "COVID-19-Faelle_7-Tage-Inzidenz_Bundeslaender.csv"));
    // One row per day, state and age group; the last month is plenty.
    const rows = parseCsv(tailCsv(text, 4000), ",");
    if (!rows[0] || !("Inzidenz_7-Tage" in rows[0])) throw new Error("RKI COVID: unexpected columns");
    const totals = rows.filter((r) => r.Altersgruppe === "00+");
    const day = totals
      .map((r) => r.Meldedatum)
      .sort()
      .at(-1);
    if (!day) throw new Error("RKI COVID: no rows");
    const weekBefore = new Date(Date.parse(day) - 7 * 86_400_000).toISOString().slice(0, 10);
    const previous = new Map(
      totals.filter((r) => r.Meldedatum === weekBefore).map((r) => [r.Bundesland_id, num(r["Inzidenz_7-Tage"])]),
    );
    return compact(
      totals
        .filter((r) => r.Meldedatum === day)
        .map((r) => {
          const state = GERMAN_STATES[r.Bundesland_id];
          const incidence = num(r["Inzidenz_7-Tage"]);
          if (!state || incidence === undefined) return undefined;
          const cases = num(r["Faelle_7-Tage"]);
          return point(state.lon, state.lat, {
            title: state.name,
            value: incidence,
            label: `${cases} COVID-19 cases in 7 days`,
            time: day,
            extra: {
              cases_7_days: cases ?? null,
              cases_per_100k: incidence,
              per_100k_week_before: previous.get(r.Bundesland_id) ?? null,
            },
          });
        }),
    );
  },
});
