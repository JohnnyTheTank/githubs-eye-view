import { parseCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature, point } from "../lib/define.ts";

const DAYS = 30;

/** English names for LotWatch's (German) reason codes. */
const REASON: Record<string, string> = {
  krankheitserreger: "pathogens",
  kontaminant: "contaminants",
  allergen: "undeclared allergens",
  rueckstand: "residues",
  gesundheitsschaedlich: "harmful to health",
  fremdkoerper: "foreign bodies",
  qualitaet: "quality defect",
  sonstiges: "other",
};

/** The most common German hazard words, translated for the popup. */
const HAZARD_WORDS: [RegExp, string][] = [
  [/\(nicht deklariert\)/g, "(undeclared)"],
  [/Salmonellen/g, "Salmonella"],
  [/Aflatoxine/g, "Aflatoxins"],
  [/Pestizidrückstände/g, "Pesticide residues"],
  [/Schalenfrüchte/g, "Tree nuts"],
  [/Erdnüsse/g, "Peanuts"],
  [/Milch/g, "Milk"],
  [/Weizen/g, "wheat"],
  [/Fremdkörper/g, "Foreign bodies"],
  [/Schimmel/g, "Mould"],
  [/Senf/g, "Mustard"],
  [/Sesam/g, "Sesame"],
  [/Ei\b/g, "Egg"],
];

function hazardEn(h: string): string {
  return HAZARD_WORDS.reduce((s, [re, en]) => s.replace(re, en), h);
}

function top(counts: Map<string, number>, n: number): string | null {
  const s = [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => `${k} (${v})`)
    .join(", ");
  return s || null;
}

export default defineSource({
  id: "food-recalls",
  name: "Food recalls and alerts",
  repo: "roebib68/lotwatch",
  category: "society",
  theme: "health",
  description:
    "Food recalls and safety alerts (EU RASFF, France, US FDA, Canada, UK, Ireland) notified by a country in the past 30 days.",
  unit: "alerts in 30 days",
  color: "#f9844a",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "daten/meldungen.csv"), { maxBytes: 60_000_000 }));
    if (!rows.length || !("meldeland" in rows[0]) || !("veroeffentlicht_am" in rows[0])) {
      throw new Error("meldungen.csv: unexpected columns");
    }
    // Several versions of one case may exist; keep the newest.
    const latest = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const id = r.vorgang_id || r.id;
      const prev = latest.get(id);
      if (!prev || Number(r.version) >= Number(prev.version)) latest.set(id, r);
    }
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const agg = new Map<
      string,
      {
        name: string;
        lon: number;
        lat: number;
        n: number;
        last: string;
        reasons: Map<string, number>;
        hazards: Map<string, number>;
      }
    >();
    for (const r of latest.values()) {
      if (!r.veroeffentlicht_am || r.veroeffentlicht_am < since) continue;
      const c = ctx.gaz.country(r.meldeland) ?? ctx.gaz.country(r.land);
      if (!c) continue;
      const a = agg.get(c.iso2) ?? {
        name: c.name,
        lon: c.lon,
        lat: c.lat,
        n: 0,
        last: "",
        reasons: new Map(),
        hazards: new Map(),
      };
      a.n++;
      if (r.veroeffentlicht_am > a.last) a.last = r.veroeffentlicht_am;
      const reason = REASON[r.grund] ?? r.grund;
      if (reason) a.reasons.set(reason, (a.reasons.get(reason) ?? 0) + 1);
      for (const raw of (r.erreger_stoff || "").split("|").filter(Boolean)) {
        const h = hazardEn(raw);
        a.hazards.set(h, (a.hazards.get(h) ?? 0) + 1);
      }
      agg.set(c.iso2, a);
    }
    const out: GeoFeature[] = [];
    for (const a of agg.values()) {
      const f = point(a.lon, a.lat, {
        title: a.name,
        value: a.n,
        label: `${a.n} alerts`,
        time: new Date(a.last).toISOString(),
        extra: { top_reasons: top(a.reasons, 3), top_hazards: top(a.hazards, 3), latest: a.last },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
