import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Summit coordinates [lon, lat] of Philippine volcanoes (Smithsonian Global Volcanism Program). */
const VOLCANOES: Record<string, [number, number]> = {
  Mayon: [123.685, 13.257],
  Taal: [120.993, 14.002],
  Kanlaon: [123.132, 10.412],
  Bulusan: [124.056, 12.77],
  Pinatubo: [120.35, 15.13],
  "Hibok-Hibok": [124.673, 9.203],
  Smith: [121.917, 19.523],
  Didicas: [122.202, 19.077],
  Matutum: [125.07, 6.36],
  Parker: [124.892, 6.113],
  Iriga: [123.457, 13.457],
  Banahaw: [121.48, 14.07],
  Musuan: [125.068, 7.877],
  Ragang: [124.505, 7.695],
  Babuyan: [121.948, 19.523],
  Cagua: [122.112, 18.222],
};

const LEVEL_TEXT = [
  "normal",
  "low-level unrest",
  "increasing unrest",
  "magmatic unrest",
  "hazardous eruption imminent",
  "hazardous eruption",
];

export default defineSource({
  id: "philippines-volcano-alerts",
  name: "Volcano alert levels (Philippines)",
  repo: "krystasis/ph-hazards",
  category: "nature",
  theme: "hazards",
  description:
    "A monitored Philippine volcano with its current PHIVOLCS alert level (0 = normal … 5 = hazardous eruption).",
  unit: "alert level 0–5",
  color: "#ff2e2e",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data/volcano_alert")).filter((f) =>
      /^\d{4}\.csv$/.test(f.name),
    );
    const file = files.at(-1);
    if (!file) throw new Error("no volcano alert CSV");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", file.path)));
    // Latest row per volcano.
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const prev = latest.get(r.volcano);
      if (!prev || r.date_pht >= prev.date_pht) latest.set(r.volcano, r);
    }
    const out: GeoFeature[] = [];
    for (const [name, r] of latest) {
      const c = VOLCANOES[name];
      if (!c) {
        console.warn(`philippines-volcano-alerts: no coordinates for ${name}`);
        continue;
      }
      const level = Number(r.alert_level);
      const f = point(c[0], c[1], {
        title: `${name} Volcano`,
        value: level,
        label: `Alert level ${level}${LEVEL_TEXT[level] ? ` (${LEVEL_TEXT[level]})` : ""}`,
        time: r.date_pht,
      });
      if (f) out.push(f);
    }
    if (out.length === 0) throw new Error("no volcano could be placed");
    return out;
  },
});
