import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 7;

/** English names for the city's report categories. */
const CATEGORY: Record<string, string> = {
  Sonstiges: "Other",
  "Wilder Müll": "Illegal dumping",
  Gefahrenstelle: "Hazard",
  "Gehweg - Verschmutzung": "Dirty pavement",
  "Gehweg - Schäden": "Damaged pavement",
  Straßenbeleuchtung: "Street lighting",
  Ampel: "Traffic light",
  Verkehrszeichen: "Traffic sign",
  "Straße - Verschmutzung": "Dirty road",
  "Straße - Schäden": "Road damage",
  Schlagloch: "Pothole",
  "SSB Haltestelle": "Tram/bus stop",
  Begrünung: "Greenery",
  "Radweg - Scherben": "Broken glass on cycle path",
  "Radweg - Verschmutzung": "Dirty cycle path",
  "Radweg - Schäden": "Damaged cycle path",
  "Straßeneinlauf - verstopft": "Blocked drain",
  Bäder: "Public baths",
  "Brunnen / Gewässer": "Fountain / water",
};

export default defineSource({
  id: "stuttgart-gelbe-karten",
  name: "Stuttgart citizen reports",
  repo: "mfa/gelbekarten_stuttgart",
  category: "society",
  theme: "culture",
  description:
    "An issue reported to the City of Stuttgart's 'Gelbe Karte' service in the past week (rubbish, hazards, lights).",
  color: "#ffe14d",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    let files = await ctx.listDir(this.repo, "main", `data/${year}`);
    if (files.length < DAYS) files = [...(await ctx.listDir(this.repo, "main", `data/${year - 1}`)), ...files];
    const recent = files.filter((f) => /^\d{4}-\d{2}-\d{2}\.csv$/.test(f.name)).slice(-DAYS);
    if (!recent.length) throw new Error("no daily CSV files found");
    const texts = await Promise.all(recent.map((f) => ctx.text(ctx.raw(this.repo, "main", f.path))));
    const rows = texts.flatMap((t) => parseCsv(t));
    return compact(
      rows.map((r) => {
        const cat = CATEGORY[r.category] ?? r.category;
        // "In der Nähe von Königstraße 12" → "near Königstraße" (street only, no house numbers).
        const street = (r.location ?? "")
          .replace(/^In der Nähe von\s+/i, "")
          .replace(/\s+\d+\s*[a-z]?$/i, "")
          .trim();
        return point(r.lon, r.lat, {
          title: cat || "Report",
          label: street ? `near ${street}` : undefined,
          // The scraper runs on GitHub Actions, so timestamps are UTC.
          time: r.first_seen_at_timestamp ? `${r.first_seen_at_timestamp}Z` : undefined,
          extra: { category_de: r.category || null, street: street || null, date: r.first_seen_date || null },
        });
      }),
    );
  },
});
