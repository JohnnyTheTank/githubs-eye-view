import { parseCsv, tailCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";
import { GERMAN_STATES } from "./_rki.ts";

export default defineSource({
  id: "germany-hospital-bed-occupancy",
  name: "German hospital bed occupancy",
  repo: "robert-koch-institut/Krankenhaus-Bettenbelegung_in_Deutschland",
  category: "society",
  theme: "health",
  description: "Share of normal-ward hospital beds occupied in a German state on the last reported day.",
  unit: "% of beds occupied",
  color: "#ffa8c5",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "Krankenhaus-Bettenbelegung_Bundeslaender.csv"));
    const rows = parseCsv(tailCsv(csv, 200), ",");
    if (!rows[0] || !("betten_gesamt_belegt_anteil" in rows[0])) throw new Error("bed register: unexpected columns");
    const day =
      rows
        .map((r) => r.berichtsdatum)
        .sort()
        .at(-1) ?? "";
    const out: GeoFeature[] = [];
    for (const r of rows) {
      if (r.berichtsdatum !== day) continue;
      const state = GERMAN_STATES[r.bundesland_id];
      const share = num(r.betten_gesamt_belegt_anteil);
      if (!state || share === undefined) continue;
      const percent = Math.round(share * 1000) / 10;
      const f = point(state.lon, state.lat, {
        title: state.name,
        value: percent,
        label: `${percent}% occupied`,
        time: day,
        extra: {
          adult_beds_free: num(r.betten_erwachsene_frei_absolut) ?? null,
          child_beds_free: num(r.betten_kinder_frei_absolut) ?? null,
          beds_occupied: num(r.betten_gesamt_belegt_absolut) ?? null,
          hospitals_reporting: num(r.kliniken_meldend_belegt) ?? null,
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
