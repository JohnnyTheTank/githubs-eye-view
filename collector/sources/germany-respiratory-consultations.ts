import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** RKI's spelling of each Bundesland → its capital, used as the dot's position. */
const CAPITALS: Record<string, string> = {
  "Baden-Wuerttemberg": "Stuttgart",
  Bayern: "Munich",
  Berlin: "Berlin",
  Brandenburg: "Potsdam",
  Bremen: "Bremen",
  Hamburg: "Hamburg",
  Hessen: "Wiesbaden",
  "Mecklenburg-Vorpommern": "Schwerin",
  Niedersachsen: "Hannover",
  "Nordrhein-Westfalen": "Düsseldorf",
  "Rheinland-Pfalz": "Mainz",
  Saarland: "Saarbrücken",
  Sachsen: "Dresden",
  "Sachsen-Anhalt": "Magdeburg",
  "Schleswig-Holstein": "Kiel",
  Thueringen: "Erfurt",
};

export default defineSource({
  id: "germany-respiratory-consultations",
  name: "Germany doctor visits for colds & flu",
  repo: "robert-koch-institut/ARE-Konsultationsinzidenz",
  category: "society",
  theme: "health",
  description: "Weekly doctor consultations for acute respiratory illness in each German state.",
  unit: "visits per 100,000 residents",
  color: "#00bbf9",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "ARE-Konsultationsinzidenz.tsv")), "\t");
    const total = rows.filter((r) => r.Altersgruppe === "00+" && num(r.ARE_Konsultationsinzidenz) !== undefined);
    const week =
      total
        .map((r) => r.Kalenderwoche)
        .sort()
        .at(-1) ?? "";
    if (!week) throw new Error("ARE: no rows");
    return compact(
      total
        .filter((r) => r.Kalenderwoche === week)
        .map((r) => {
          const capital = ctx.gaz.city(CAPITALS[r.Bundesland], "DE");
          if (!capital) return undefined;
          const value = num(r.ARE_Konsultationsinzidenz) as number;
          return point(capital.lon, capital.lat, {
            title: r.Bundesland.replace("ue", "ü"),
            value,
            label: `${value} per 100k`,
            extra: { week },
          });
        }),
    );
  },
});
