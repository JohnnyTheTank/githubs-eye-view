import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 7;
const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "31 January 2026 - 11:43 PM" (Philippine time, UTC+8) → epoch ms */
function parsePht(s: string): number {
  const m = /^(\d{1,2}) (\w+) (\d{4}) - (\d{1,2}):(\d{2}) (AM|PM)$/i.exec(s.trim());
  if (!m) return Number.NaN;
  const mon = MONTHS.indexOf(m[2].toLowerCase());
  let h = Number(m[4]) % 12;
  if (m[6].toUpperCase() === "PM") h += 12;
  return Date.UTC(Number(m[3]), mon, Number(m[1]), h - 8, Number(m[5]));
}

export default defineSource({
  id: "phivolcs-earthquakes",
  name: "Earthquakes (Philippines, PHIVOLCS scraper)",
  repo: "zekejulia/phivolcs-earthquake-data-scraper",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake from the PHIVOLCS bulletin list during the past week, collected by an independent scraper.",
  unit: "magnitude",
  color: "#f9a03f",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    let text: string;
    try {
      text = await ctx.text(ctx.raw(this.repo, "main", `data/phivolcs_earthquake_${year}.csv`));
    } catch {
      // Early January, before the new year's file exists.
      text = await ctx.text(ctx.raw(this.repo, "main", `data/phivolcs_earthquake_${year - 1}.csv`));
    }
    const rows = parseCsv(text);
    if (rows.length === 0 || !("Date-Time" in rows[0])) throw new Error("unexpected CSV header");
    const cutoff = Date.now() - WINDOW_DAYS * 86_400_000;
    return compact(
      rows
        .map((r) => ({ r, t: parsePht(r["Date-Time"] ?? "") }))
        .filter(({ t }) => t >= cutoff)
        .sort((a, b) => b.t - a.t)
        .map(({ r, t }) =>
          point(r.Longitude, r.Latitude, {
            // The file is UTF-8 read as Latin-1 once: "53Â°" → "53°"
            title: (r.Location ?? "Earthquake")
              .replace(/Â°/g, "°")
              .replace(/\s+/g, " ")
              .trim()
              .replace(/^0+(\d)/, "$1"),
            value: Number(r.Magnitude),
            label: `M${r.Magnitude}`,
            time: new Date(t).toISOString(),
            extra: { depth_km: Number(r.Depth) },
          }),
        ),
    );
  },
});
