import { parseCsv } from "../lib/csv.ts";
import { type GeoFeature, num, point, type SourceContext } from "../lib/define.ts";
import { GERMAN_STATES, isoWeekStart } from "./_rki.ts";

/**
 * Weekly notified cases per German state from an RKI TSV (columns Meldewoche, Region_Id, Altersgruppe,
 * Fallzahl, Inzidenz). The newest week is still filling up, so the last complete one is used.
 */
export async function weeklyStateCases(ctx: SourceContext, url: string, disease: string): Promise<GeoFeature[]> {
  const rows = parseCsv(await ctx.text(url), "\t");
  if (!rows[0] || !("Meldewoche" in rows[0]) || !("Region_Id" in rows[0])) {
    throw new Error("RKI cases: unexpected columns");
  }
  const weeks = [...new Set(rows.map((r) => r.Meldewoche))].sort();
  const week = weeks.at(-2);
  const before = weeks.at(-3);
  if (!week) throw new Error("RKI cases: not enough weeks");
  const total = (r: Record<string, string>) => r.Altersgruppe === "00+";
  const previous = new Map(
    rows.filter((r) => r.Meldewoche === before && total(r)).map((r) => [r.Region_Id, num(r.Fallzahl)]),
  );
  const out: GeoFeature[] = [];
  for (const r of rows) {
    if (r.Meldewoche !== week || !total(r)) continue;
    const state = GERMAN_STATES[r.Region_Id];
    const cases = num(r.Fallzahl);
    if (!state || cases === undefined) continue;
    const incidence = num(r.Inzidenz);
    const f = point(state.lon, state.lat, {
      title: state.name,
      value: incidence ?? cases,
      label: `${cases} ${disease} cases`,
      time: isoWeekStart(week),
      extra: {
        week,
        cases,
        cases_per_100k: incidence ?? null,
        cases_week_before: previous.get(r.Region_Id) ?? null,
      },
    });
    if (f) out.push(f);
  }
  return out;
}
