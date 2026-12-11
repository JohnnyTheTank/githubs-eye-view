import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const MAX_AGE_DAYS = 28;

/** Site names the Gazetteer spells differently. */
const ALIASES: Record<string, string> = {
  München: "Munich",
  Nürnberg: "Nuremberg",
  Greifswald: "Universitäts- und Hansestadt Greifswald",
  Marburg: "Marburg an der Lahn",
  Hanau: "Hanau am Main",
  Ludwigshafen: "Ludwigshafen am Rhein",
  "Frankfurt (Oder)": "Frankfurt (Oder)",
};

export default defineSource({
  id: "germany-wastewater-covid",
  name: "Germany COVID in wastewater",
  repo: "robert-koch-institut/Abwassersurveillance_AMELAG",
  category: "society",
  theme: "health",
  description: "Latest SARS-CoV-2 viral load measured at German sewage treatment plants.",
  unit: "thousand gene copies per litre",
  color: "#9ef01a",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "amelag_einzelstandorte.tsv"));
    const rows = parseCsv(text, "\t").filter((r) => r.typ === "SARS-CoV-2" && num(r.viruslast) !== undefined);
    if (rows.length === 0) throw new Error("AMELAG: no SARS-CoV-2 rows");
    const newest =
      rows
        .map((r) => r.datum)
        .sort()
        .at(-1) ?? "";
    const floor = new Date(Date.parse(newest) - MAX_AGE_DAYS * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      if (r.datum < floor) continue;
      const old = latest.get(r.standort);
      if (!old || old.datum < r.datum) latest.set(r.standort, r);
    }
    return compact(
      [...latest.values()].map((r) => {
        // Sites are named after their town, sometimes with a qualifier ("Halle (Saale)", "Frankfurt-Niederrad").
        const name = r.standort.replace(/\s*\(.*?\)\s*/g, " ").trim();
        // Never fall back to the first word for "Frankfurt (Oder)": that is a different Frankfurt.
        const place = ALIASES[r.standort]
          ? ctx.gaz.city(ALIASES[r.standort], "DE")
          : [name, name.split(/[\s/,_]+/)[0], name.split(/[\s/,_-]+/)[0]]
              .map((n) => ctx.gaz.city(ALIASES[n] ?? n, "DE"))
              .find((p) => p !== undefined);
        if (!place) return undefined;
        const value = Math.round((num(r.viruslast) as number) / 100) / 10;
        return point(place.lon, place.lat, {
          title: r.standort,
          value,
          label: `${value}k copies/L`,
          time: r.datum,
          extra: {
            state: r.bundesland,
            residents_served: num(r.einwohner) ?? null,
            below_quantification_limit: r.unter_bg === "ja",
          },
        });
      }),
    );
  },
});
