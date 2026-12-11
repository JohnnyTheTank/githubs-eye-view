import { compact, defineSource, point } from "../lib/define.ts";

/** Approximate centres [lon, lat] of Abidjan's communes and neighbouring towns, from common map knowledge. */
const COMMUNES: Record<string, [number, number]> = {
  abobo: [-4.016, 5.424],
  adjame: [-4.024, 5.366],
  anyama: [-4.052, 5.495],
  attecoube: [-4.042, 5.34],
  bingerville: [-3.886, 5.355],
  cocody: [-3.974, 5.355],
  riviera: [-3.96, 5.36],
  "ii plateaux": [-3.995, 5.372],
  williamsville: [-4.02, 5.372],
  abobodoume: [-4.047, 5.325],
  allokoi: [-4.07, 5.43],
  adjouffou: [-3.91, 5.248],
  anoumabo: [-3.975, 5.31],
  vridi: [-4.0, 5.258],
  alepe: [-3.664, 5.5],
  angre: [-3.99, 5.397],
  koumassi: [-3.953, 5.3],
  marcory: [-3.983, 5.303],
  plateau: [-4.019, 5.323],
  "port bouet": [-3.93, 5.256],
  treichville: [-4.008, 5.294],
  yopougon: [-4.086, 5.337],
  songon: [-4.26, 5.34],
  bassam: [-3.74, 5.21],
  "grand bassam": [-3.74, 5.21],
};

export default defineSource({
  id: "abidjan-duty-pharmacies",
  name: "Pharmacies on duty in Abidjan",
  repo: "zoumana84/pharmacie-de-garde-data",
  category: "society",
  theme: "health",
  description: "Pharmacies on duty this week in one commune of Abidjan, Côte d'Ivoire, placed at the commune's centre.",
  unit: "pharmacies on duty",
  color: "#f7b801",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json(ctx.raw(this.repo, "main", "garde.json"));
    if (!Array.isArray(data?.pharmacies) || !Array.isArray(data?.weeks)) {
      throw new Error("garde.json: unexpected shape");
    }
    const today = new Date().toISOString().slice(0, 10);
    const week = data.weeks.find((w: any) => w.start <= today && today <= w.end);
    if (!week) throw new Error("garde.json: no roster for today");
    const zones = new Map<string, string[]>();
    for (const p of data.pharmacies) {
      if (p.weekStart !== week.start) continue;
      const zone = String(p.zone || p.commune || "").trim();
      if (!zone) continue;
      zones.set(zone, [...(zones.get(zone) ?? []), String(p.name)]);
    }
    const key = (s: string) =>
      s
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    return compact(
      [...zones].map(([zone, names]) => {
        const k = key(zone);
        // Longest name first, so "Abobodoumé" is not taken for "Abobo".
        const at = Object.entries(COMMUNES)
          .sort((a, b) => b[0].length - a[0].length)
          .find(([c]) => k.includes(c))?.[1];
        if (!at) return undefined;
        return point(at[0], at[1], {
          title: zone,
          value: names.length,
          label: `${names.length} on duty`,
          time: week.start,
          extra: { from: week.start, until: week.end, pharmacies: names.slice(0, 15).join(", ") },
        });
      }),
    );
  },
});
