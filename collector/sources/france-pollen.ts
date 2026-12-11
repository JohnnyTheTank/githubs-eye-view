import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/**
 * Centre [name, lon, lat] of every metropolitan département: the mean of its communes' centres from
 * https://geo.api.gouv.fr/communes?fields=code,centre,codeDepartement (computed once, December 2026).
 */
const DEPARTEMENTS: Record<string, [string, number, number]> = {
  "01": ["Ain", 5.32, 46.09],
  "02": ["Aisne", 3.53, 49.555],
  "03": ["Allier", 3.183, 46.352],
  "04": ["Alpes-de-Haute-Provence", 6.145, 44.075],
  "05": ["Hautes-Alpes", 6.132, 44.579],
  "06": ["Alpes-Maritimes", 7.106, 43.848],
  "07": ["Ardèche", 4.457, 44.783],
  "08": ["Ardennes", 4.654, 49.615],
  "09": ["Ariège", 1.525, 42.968],
  "10": ["Aube", 4.184, 48.301],
  "11": ["Aude", 2.334, 43.12],
  "12": ["Aveyron", 2.599, 44.287],
  "13": ["Bouches-du-Rhône", 5.23, 43.558],
  "14": ["Calvados", -0.324, 49.152],
  "15": ["Cantal", 2.654, 45.047],
  "16": ["Charente", 0.151, 45.7],
  "17": ["Charente-Maritime", -0.649, 45.774],
  "18": ["Cher", 2.522, 47.033],
  "19": ["Corrèze", 1.844, 45.315],
  "21": ["Côte-d'Or", 4.791, 47.38],
  "22": ["Côtes-d'Armor", -2.855, 48.484],
  "23": ["Creuse", 2.033, 46.092],
  "24": ["Dordogne", 0.742, 45.064],
  "25": ["Doubs", 6.367, 47.227],
  "26": ["Drôme", 5.133, 44.694],
  "27": ["Eure", 1.004, 49.141],
  "28": ["Eure-et-Loir", 1.39, 48.439],
  "29": ["Finistère", -4.135, 48.294],
  "2A": ["Corse-du-Sud", 8.949, 41.902],
  "2B": ["Haute-Corse", 9.28, 42.439],
  "30": ["Gard", 4.197, 44.023],
  "31": ["Haute-Garonne", 1.138, 43.335],
  "32": ["Gers", 0.462, 43.663],
  "33": ["Gironde", -0.345, 44.817],
  "34": ["Hérault", 3.423, 43.588],
  "35": ["Ille-et-Vilaine", -1.635, 48.188],
  "36": ["Indre", 1.611, 46.771],
  "37": ["Indre-et-Loire", 0.665, 47.261],
  "38": ["Isère", 5.488, 45.318],
  "39": ["Jura", 5.676, 46.768],
  "40": ["Landes", -0.735, 43.81],
  "41": ["Loir-et-Cher", 1.307, 47.648],
  "42": ["Loire", 4.197, 45.722],
  "43": ["Haute-Loire", 3.762, 45.14],
  "44": ["Loire-Atlantique", -1.68, 47.338],
  "45": ["Loiret", 2.341, 47.962],
  "46": ["Lot", 1.633, 44.645],
  "47": ["Lot-et-Garonne", 0.481, 44.392],
  "48": ["Lozère", 3.49, 44.55],
  "49": ["Maine-et-Loire", -0.487, 47.38],
  "50": ["Manche", -1.345, 49.108],
  "51": ["Marne", 4.194, 48.961],
  "52": ["Haute-Marne", 5.257, 48.111],
  "53": ["Mayenne", -0.671, 48.145],
  "54": ["Meurthe-et-Moselle", 6.168, 48.782],
  "55": ["Meuse", 5.383, 49.017],
  "56": ["Morbihan", -2.781, 47.81],
  "57": ["Moselle", 6.622, 49.047],
  "58": ["Nièvre", 3.491, 47.144],
  "59": ["Nord", 3.259, 50.417],
  "60": ["Oise", 2.422, 49.43],
  "61": ["Orne", 0.103, 48.64],
  "62": ["Pas-de-Calais", 2.338, 50.459],
  "63": ["Puy-de-Dôme", 3.173, 45.731],
  "64": ["Pyrénées-Atlantiques", -0.663, 43.324],
  "65": ["Hautes-Pyrénées", 0.209, 43.136],
  "66": ["Pyrénées-Orientales", 2.557, 42.608],
  "67": ["Bas-Rhin", 7.546, 48.676],
  "68": ["Haut-Rhin", 7.274, 47.801],
  "69": ["Rhône", 4.664, 45.854],
  "70": ["Haute-Saône", 6.1, 47.627],
  "71": ["Saône-et-Loire", 4.622, 46.618],
  "72": ["Sarthe", 0.226, 48.041],
  "73": ["Savoie", 6.184, 45.543],
  "74": ["Haute-Savoie", 6.297, 46.07],
  "75": ["Paris", 2.347, 48.859],
  "76": ["Seine-Maritime", 0.983, 49.666],
  "77": ["Seine-et-Marne", 2.916, 48.662],
  "78": ["Yvelines", 1.84, 48.853],
  "79": ["Deux-Sèvres", -0.305, 46.501],
  "80": ["Somme", 2.31, 49.941],
  "81": ["Tarn", 2.113, 43.803],
  "82": ["Tarn-et-Garonne", 1.216, 44.063],
  "83": ["Var", 6.218, 43.432],
  "84": ["Vaucluse", 5.163, 44.012],
  "85": ["Vendée", -1.254, 46.651],
  "86": ["Vienne", 0.415, 46.608],
  "87": ["Haute-Vienne", 1.238, 45.886],
  "88": ["Vosges", 6.322, 48.234],
  "89": ["Yonne", 3.61, 47.852],
  "90": ["Territoire de Belfort", 6.933, 47.625],
  "91": ["Essonne", 2.263, 48.551],
  "92": ["Hauts-de-Seine", 2.253, 48.845],
  "93": ["Seine-Saint-Denis", 2.467, 48.91],
  "94": ["Val-de-Marne", 2.457, 48.783],
  "95": ["Val-d'Oise", 2.15, 49.076],
};

/** Pollen taxa in the files: code_* = index 1 (very low) … 6 (extremely high). */
const TAXA: Record<string, string> = {
  code_ambr: "ragweed",
  code_arm: "mugwort",
  code_aul: "alder",
  code_boul: "birch",
  code_gram: "grasses",
  code_oliv: "olive",
};
const LEVELS = ["", "very low", "low", "moderate", "high", "very high", "extremely high"];

export default defineSource({
  id: "france-pollen",
  name: "Pollen forecast (France)",
  repo: "dimitri-tn/pollena-pollen-data",
  category: "nature",
  theme: "environment",
  description:
    "A French département with today's pollen index averaged over its communes, from the regional air-quality agencies.",
  unit: "pollen index 1 (very low) – 6 (extremely high)",
  color: "#f4e04d",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "data/communes")).filter((f) => f.name.endsWith(".json"));
    if (files.length === 0) throw new Error("no commune files");
    const today = new Date().toISOString().slice(0, 10);
    // Per département: sum and max of the overall index, and the max index per taxon.
    const agg = new Map<
      string,
      { sum: number; n: number; max: number; taxa: Record<string, number>; source: string; date: string }
    >();
    for (let i = 0; i < files.length; i += 8) {
      const batch = await Promise.all(
        files.slice(i, i + 8).map((f) => ctx.json<any[]>(ctx.raw(this.repo, "main", f.path))),
      );
      for (const rows of batch) {
        if (!Array.isArray(rows)) continue;
        // Each commune has one row per forecast day: take today's, or the earliest one if today is missing.
        const pick = new Map<string, any>();
        for (const r of rows) {
          const prev = pick.get(r.code_zone);
          const better = !prev || r.date_ech === today || (prev.date_ech !== today && r.date_ech < prev.date_ech);
          if (better) pick.set(r.code_zone, r);
        }
        for (const r of pick.values()) {
          const code = String(r.code_zone);
          const dep = code.startsWith("97") ? code.slice(0, 3) : code.slice(0, 2);
          const q = Number(r.code_qual);
          if (!Number.isFinite(q) || q <= 0) continue;
          const a = agg.get(dep) ?? {
            sum: 0,
            n: 0,
            max: 0,
            taxa: {} as Record<string, number>,
            source: r.source ?? "",
            date: r.date_ech,
          };
          a.sum += q;
          a.n++;
          a.max = Math.max(a.max, q);
          for (const k of Object.keys(TAXA)) {
            const v = Number(r[k]);
            if (Number.isFinite(v)) a.taxa[k] = Math.max(a.taxa[k] ?? 0, v);
          }
          agg.set(dep, a);
        }
      }
    }
    const out: GeoFeature[] = [];
    for (const [dep, a] of agg) {
      const d = DEPARTEMENTS[dep];
      if (!d) continue;
      const mean = Math.round((a.sum / a.n) * 10) / 10;
      const top = Object.entries(a.taxa).sort((x, y) => y[1] - x[1])[0];
      const f = point(d[1], d[2], {
        title: `${d[0]} (${dep})`,
        value: mean,
        label: `${LEVELS[Math.round(mean)] ?? mean} (max ${LEVELS[a.max] ?? a.max})`,
        time: a.date,
        extra: {
          communes: a.n,
          max_index: a.max,
          main_pollen: top && top[1] > 1 ? `${TAXA[top[0]]} (${LEVELS[top[1]]})` : null,
          agency: a.source || null,
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
