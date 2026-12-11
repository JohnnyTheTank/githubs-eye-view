import { parseCsv, tailCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";
import { GERMAN_STATES } from "./_rki.ts";

export default defineSource({
  id: "germany-icu-occupancy",
  name: "German intensive-care beds",
  repo: "robert-koch-institut/Intensivkapazitaeten_und_Intensivbettenbelegung_in_Deutschland",
  category: "society",
  theme: "health",
  description: "Share of intensive-care beds occupied in a German state today, from the DIVI intensive care register.",
  unit: "% of ICU beds occupied",
  color: "#ff5d8f",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "Intensivregister_Bundeslaender_Kapazitaeten.csv"));
    // About 32 rows a day; the tail holds the last few days.
    const rows = parseCsv(tailCsv(csv, 300), ",");
    if (!rows[0] || !("intensivbetten_belegt" in rows[0])) throw new Error("ICU register: unexpected columns");
    const day =
      rows
        .map((r) => r.datum)
        .sort()
        .at(-1) ?? "";
    const states = new Map<string, { used: number; free: number; reserve: number; units: number }>();
    for (const r of rows) {
      if (r.datum !== day) continue;
      const s = states.get(r.bundesland_id) ?? { used: 0, free: 0, reserve: 0, units: 0 };
      s.used += num(r.intensivbetten_belegt) ?? 0;
      s.free += num(r.intensivbetten_frei) ?? 0;
      s.reserve += num(r.intensivbetten_7_tage_notfallreserve) ?? 0;
      s.units = Math.max(s.units, num(r.anzahl_meldebereiche) ?? 0);
      states.set(r.bundesland_id, s);
    }
    const out: GeoFeature[] = [];
    for (const [id, s] of states) {
      const state = GERMAN_STATES[id];
      if (!state || s.used + s.free === 0) continue;
      const share = Math.round((1000 * s.used) / (s.used + s.free)) / 10;
      const f = point(state.lon, state.lat, {
        title: state.name,
        value: share,
        label: `${share}% occupied`,
        time: day,
        extra: { beds_occupied: s.used, beds_free: s.free, emergency_reserve: s.reserve, reporting_units: s.units },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
