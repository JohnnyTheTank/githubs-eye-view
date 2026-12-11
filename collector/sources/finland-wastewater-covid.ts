import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "finland-wastewater-covid",
  name: "Finland COVID in wastewater",
  repo: "turvanen/jatevedet",
  category: "society",
  theme: "health",
  description: "Latest SARS-CoV-2 RNA level at the wastewater plants in Finland's national surveillance.",
  unit: "normalised RNA count",
  color: "#80ffdb",
  license: "unspecified",
  async collect(ctx) {
    // One report per publication date; the file name ends in that date.
    const reports = (await ctx.listDir(this.repo, "main", "data"))
      .map((f) => ({ ...f, date: /Hengitystie.*(\d{4}-\d{2}-\d{2})\.csv$/.exec(f.name.normalize("NFC"))?.[1] }))
      .filter((f) => f.date)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const report = reports[reports.length - 1];
    if (!report) throw new Error("jatevedet: no weekly report found");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", report.path)), ",").filter(
      (r) => r.Virus === "SARS-CoV-2" && r.Puhdistamo !== "Aggregoitu" && num(r["Normalisoitu RNA-lukumäärä"]),
    );
    if (rows.length === 0) throw new Error(`${report.name}: no SARS-CoV-2 plant rows`);
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const old = latest.get(r.Puhdistamo);
      if (!old || old["Näytteen päivämäärä"] < r["Näytteen päivämäärä"]) latest.set(r.Puhdistamo, r);
    }
    const newest = [...latest.values()].reduce(
      (m, r) => (r["Näytteen päivämäärä"] > m ? r["Näytteen päivämäärä"] : m),
      "",
    );
    return compact(
      [...latest.values()].map((r) => {
        if (Date.parse(newest) - Date.parse(r["Näytteen päivämäärä"]) > 28 * 86_400_000) return undefined;
        const town = r["Puhdistamon sijainti"].split(/[,/]/)[0].trim();
        const place = ctx.gaz.city(town, "FI");
        if (!place) return undefined;
        const value = num(r["Normalisoitu RNA-lukumäärä"]) as number;
        return point(place.lon, place.lat, {
          title: `${r.Puhdistamo}, ${town}`,
          value,
          label: value.toLocaleString("en-US"),
          time: r["Näytteen päivämäärä"],
          extra: { customers_served: num(r["Puhdistamon asiakasmäärä"]) ?? null },
        });
      }),
    );
  },
});
