import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Gauge coordinates (WSV PEGELONLINE station positions, rounded). */
const GAUGES: Record<string, [number, number]> = {
  "Duisburg-Ruhrort": [6.73, 51.455],
  Kaub: [7.765, 50.085],
  Koeln: [6.963, 50.937],
  Mannheim: [8.455, 49.485],
};

export default defineSource({
  id: "rhine-water-levels",
  name: "Rhine water levels",
  repo: "robjrentrop/pegelstaende_rhein",
  category: "nature",
  theme: "weather",
  description: "Latest hourly water level at four key Rhine gauges (Duisburg, Kaub, Cologne, Mannheim).",
  unit: "cm",
  color: "#00b4d8",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "pegelstaende_datawrapper.csv")));
    if (!rows.length || !("Datum" in rows[0])) throw new Error("unexpected CSV header");
    return compact(
      Object.entries(GAUGES).map(([gauge, [lon, lat]]) => {
        // Walk back to the newest row that has a value for this gauge (the last row is often "NA").
        for (let i = rows.length - 1; i >= 0; i--) {
          const v = num(rows[i][gauge]);
          if (v === undefined) continue;
          const prev = i >= 24 ? num(rows[i - 24][gauge]) : undefined;
          return point(lon, lat, {
            title: `Rhine at ${gauge === "Koeln" ? "Köln" : gauge}`,
            value: v,
            label: `${v} cm`,
            time: new Date(`${rows[i].Datum.replace(" ", "T")}+01:00`).toISOString(),
            extra: prev !== undefined ? { change_24h_cm: Math.round((v - prev) * 100) / 100 } : undefined,
          });
        }
        return undefined;
      }),
    );
  },
});
