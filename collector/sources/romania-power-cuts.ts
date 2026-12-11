import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";
import { norm } from "../lib/gazetteer.ts";

const DIR = "data/distributie-energie";
const DAYS_AHEAD = 3;

/** The grid operator's branches are named after counties or county towns. */
const BRANCH_COUNTY: Record<string, string> = {
  oradea: "bihor",
  "baia mare": "maramures",
  targoviste: "dambovita",
  focsani: "vrancea",
  ploiesti: "prahova",
  zalau: "salaj",
  bistrita: "bistrita nasaud",
  buzau: "buau",
};

/** "14/12/2026 09:00" → ms (Romanian winter time is close enough for a day window). */
function roTime(s: string | undefined): number | undefined {
  const m = /(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/.exec(s ?? "");
  return m ? Date.parse(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00+02:00`) : undefined;
}

export default defineSource({
  id: "romania-power-cuts",
  name: "Power cuts (Romania, DEER area)",
  repo: "gov2-ro/prometeu",
  category: "infrastructure",
  theme: "energy",
  description:
    "A Romanian village or town with an ongoing power fault or a planned cut in the next three days (north and centre of the country).",
  unit: "outages",
  color: "#ffc21f",
  license: "EUPL-1.2",
  async collect(ctx) {
    const load = async (file: string) =>
      parseCsv(await ctx.text(ctx.raw(this.repo, "main", `${DIR}/${file}`)), ",") as Record<string, string>[];
    const [faults, planned, places] = await Promise.all([
      load("deer-incidente.csv"),
      load("deer-intreruperi.csv"),
      ctx
        .text(ctx.raw(this.repo, "main", "data/reference/populatie-romania-siruta-coords.csv"))
        .then((t) => parseCsv(t, ",")),
    ]);
    if (!planned.length || !("ADRESA" in planned[0])) throw new Error("deer-intreruperi.csv: unexpected columns");

    // "county|locality" → coordinates; larger places come first in the file and win.
    const index = new Map<string, Record<string, string>>();
    for (const p of places) {
      const key = `${norm(p.judet)}|${norm(p.localitate)}`;
      if (!index.has(key)) index.set(key, p);
    }

    const now = Date.now();
    const found = new Map<string, { place: Record<string, string>; faults: number; planned: number; next: number }>();
    const add = (row: Record<string, string>, kind: "faults" | "planned") => {
      const start = roTime(row["DATA ÎNCEPERE"]);
      const end = roTime(row["DATA FINALIZARE"]);
      if (start === undefined || start > now + DAYS_AHEAD * 86_400_000) return;
      // Faults without an end time stay open; drop anything that finished or started days ago.
      if (end !== undefined ? end < now : start < now - 2 * 86_400_000) return;
      const branch = norm(String(row.JUDEȚ ?? row.SUCURSALA ?? "").replace(/^SDEE /i, ""));
      const county = BRANCH_COUNTY[branch] ?? branch;
      // The address lists "UAT, village, street…" or "Loc: UAT, Sat: village, Strada: …" entries.
      const seen = new Set<string>();
      for (const part of String(row.ADRESA ?? "").split(";")) {
        const bits = part.split(",").map((b) => b.replace(/^\s*(Loc|Sat):/i, "").replace(/\(.*?\)/g, ""));
        const place = index.get(`${county}|${norm(bits[1] ?? "")}`) ?? index.get(`${county}|${norm(bits[0] ?? "")}`);
        if (!place) continue;
        const key = place.siruta;
        if (seen.has(key)) continue;
        seen.add(key);
        const hit = found.get(key) ?? { place, faults: 0, planned: 0, next: start };
        hit[kind]++;
        hit.next = Math.min(hit.next, start);
        found.set(key, hit);
      }
    };
    for (const r of faults) add(r, "faults");
    for (const r of planned) add(r, "planned");

    return compact(
      [...found.values()].map((h) =>
        point(num(h.place.long), num(h.place.lat), {
          title: h.place.localitate,
          value: h.faults + h.planned,
          label: h.faults ? "Power fault" : "Planned cut",
          time: new Date(h.next).toISOString(),
          url: "https://www.distributie-energie.ro/intreruperi-deer/",
          extra: { county: h.place.judet, faults: h.faults, planned_cuts: h.planned },
        }),
      ),
    );
  },
});
