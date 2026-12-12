import { compact, defineSource, point } from "../lib/define.ts";
import type { Gazetteer, Place } from "../lib/gazetteer.ts";

/** "BORDEAUX ST JEAN" → "bordeaux"; "LYON (intramuros)" → "lyon". Tries ever shorter beginnings of the name. */
function locate(gaz: Gazetteer, station: string): Place | undefined {
  const words = station
    .replace(/\(.*?\)/g, " ")
    .replace(/\bST\b/g, "SAINT")
    .replace(/\b(TGV|VILLE)\b/g, " ")
    .trim()
    .split(/\s+/);
  for (let n = words.length; n > 0; n--) {
    const head = words.slice(0, n).join(" ");
    // A lone "SAINT" would match any saint's town.
    if (/^(SAINT|STE|LA|LE|LES)$/.test(head)) continue;
    const hit = gaz.city(head, "FR") ?? gaz.city(head.replace(/ /g, "-"), "FR");
    if (hit) return hit;
  }
  return undefined;
}

export default defineSource({
  id: "france-youth-pass-seats",
  name: "French trains with free pass seats",
  repo: "offware-apps/Railmap",
  category: "transport",
  theme: "transit",
  description:
    "Departures in the coming month with seats still free for holders of SNCF's MAX flat-rate pass, counted per departure town.",
  unit: "trains with free seats",
  color: "#b6ff00",
  license: "Licence Ouverte, source: SNCF Open Data (tgvmax); code AGPL-3.0",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "public/data/tgvmax.json"));
    if (!Array.isArray(rows)) throw new Error("tgvmax.json: not an array");
    const today = new Date().toISOString().slice(0, 10);
    const towns = new Map<string, { place: Place; trains: Set<string>; to: Map<string, number> }>();
    for (const r of rows) {
      if (r.od_happy_card !== "OUI" || r.date < today) continue;
      const place = locate(ctx.gaz, r.origine);
      if (!place) continue;
      const t = towns.get(place.name) ?? { place, trains: new Set<string>(), to: new Map<string, number>() };
      t.trains.add(`${r.date}|${r.train_no}`);
      t.to.set(r.destination, (t.to.get(r.destination) ?? 0) + 1);
      towns.set(place.name, t);
    }
    return compact(
      [...towns.values()].map((t) =>
        point(t.place.lon, t.place.lat, {
          title: t.place.name,
          value: t.trains.size,
          label: `${t.trains.size} train${t.trains.size === 1 ? "" : "s"}`,
          extra: {
            destinations: t.to.size,
            top_destinations: [...t.to]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4)
              .map(([n]) => n)
              .join(", "),
          },
        }),
      ),
    );
  },
});
