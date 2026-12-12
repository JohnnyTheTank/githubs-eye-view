import { compact, defineSource, point } from "../lib/define.ts";

/**
 * Station coordinates by SYTRAL station code, taken once from OpenStreetMap (© OpenStreetMap
 * contributors, ODbL); the repository itself has station names and codes only.
 */
const STATIONS: Record<number, [number, number]> = {
  15: [4.9219, 45.7612],
  16: [4.9089, 45.7642],
  17: [4.9008, 45.7657],
  18: [4.8894, 45.7678],
  19: [4.8823, 45.769],
  20: [4.874, 45.7705],
  21: [4.8631, 45.771],
  22: [4.8533, 45.7696],
  23: [4.8443, 45.7688],
  24: [4.836, 45.7679],
  25: [4.8358, 45.7634],
  26: [4.833, 45.7574],
  27: [4.8291, 45.753],
  41: [4.8594, 45.7672],
  42: [4.8572, 45.7615],
  43: [4.8475, 45.7593],
  44: [4.847, 45.7539],
  45: [4.8423, 45.7459],
  46: [4.8373, 45.7376],
  47: [4.8346, 45.7312],
  48: [4.831, 45.7267],
  50: [4.8145, 45.7167],
  51: [4.8052, 45.7143],
  52: [4.8043, 45.7018],
  57: [4.8318, 45.7745],
  58: [4.8275, 45.7794],
  70: [4.8877, 45.7057],
  71: [4.8875, 45.7195],
  72: [4.8873, 45.7306],
  73: [4.8866, 45.7384],
  74: [4.8787, 45.743],
  75: [4.8714, 45.7455],
  76: [4.8651, 45.7476],
  77: [4.8534, 45.7517],
  79: [4.8428, 45.7553],
  81: [4.826, 45.7602],
  82: [4.8054, 45.7664],
  83: [4.8054, 45.7747],
  84: [4.8045, 45.7806],
  91: [4.8215, 45.7624],
  92: [4.8213, 45.7586],
  96: [4.8819, 45.7869],
  97: [4.8603, 45.7502],
};

interface Outage {
  code_station: number;
  nom_station: string;
  type_equipement: string;
  equipement: string;
  debut_indispo: string;
  date_maj: string;
}

const isOutage = (r: Partial<Outage> | null): r is Outage =>
  typeof r?.code_station === "number" &&
  typeof r.nom_station === "string" &&
  (r.type_equipement === "ASCENSEUR" || r.type_equipement === "ESCALIER") &&
  !Number.isNaN(Date.parse(r.debut_indispo ?? "")) &&
  !Number.isNaN(Date.parse(r.date_maj ?? ""));

/** Station code → name from stations.toml: the `nom` of each `[stations.<code>]` section. */
function stationNames(toml: string): Map<number, string> {
  const names = new Map<number, string>();
  let code: number | undefined;
  for (const line of toml.split("\n")) {
    if (line.startsWith("[")) {
      const section = /^\[stations\.(\d+)\]/.exec(line);
      code = section ? Number(section[1]) : undefined;
    }
    const name = /^nom\s*=\s*"([^"]+)"/.exec(line)?.[1];
    if (code !== undefined && name) names.set(code, name);
  }
  return names;
}

export default defineSource({
  id: "lyon-elevator-outages",
  name: "Lifts and escalators out of service in Lyon",
  repo: "LeMyst/ascenseurs-lyon",
  category: "transport",
  theme: "transit",
  description:
    "A Lyon metro, funicular or tram station with a lift or escalator the operator reports as out of service, including those closed while a line or station is (strikes, works).",
  unit: "units out of service",
  color: "#e879f9",
  license:
    'Licence Mobilités; contains information from the "Alerte accessibilité du réseau des Transports en Commun Lyonnais" database (SYTRAL Mobilités, data.grandlyon.com)',
  async collect(ctx) {
    // The operator's raw feed, not a list of breakdowns: when a line or station closes, all its lifts and escalators
    // are in it. The file is internal to the repository's own collector, so its fields are checked before use.
    // It is not updated between midnight and 8 am in Lyon.
    const rows = await ctx.json<Outage[]>(ctx.raw(this.repo, "main", "data/dernier_releve.json"));
    if (!Array.isArray(rows) || !rows.length) throw new Error("dernier_releve.json: no outages");
    if (!rows.every(isOutage)) throw new Error("dernier_releve.json: unexpected fields");
    const updated = Math.max(...rows.map((r) => Date.parse(r.date_maj)));
    if (!(Date.now() - updated < 3 * 86_400_000)) throw new Error("dernier_releve.json is stale");
    // The feed uses some commercial names; stations.toml has the proper ones, but not for every station.
    const names = stationNames(await ctx.text(ctx.raw(this.repo, "main", "data/stations.toml")));
    const byStation = new Map<number, Outage[]>();
    for (const r of rows) {
      // Announced works that have not started yet are not outages.
      if (Date.parse(r.debut_indispo) > updated) continue;
      byStation.set(r.code_station, [...(byStation.get(r.code_station) ?? []), r]);
    }
    return compact(
      [...byStation].map(([code, list]) => {
        const at = STATIONS[code];
        if (!at) return undefined;
        const lifts = list.filter((r) => r.type_equipement === "ASCENSEUR").length;
        const escalators = list.length - lifts;
        return point(at[0], at[1], {
          title: names.get(code) ?? list[0].nom_station,
          value: list.length,
          label: `${list.length} out of service`,
          time: new Date(updated).toISOString(),
          url: "https://data.grandlyon.com/portail/fr/jeux-de-donnees/alerte-accessibilite-reseau-transports-commun-lyonnais/info",
          extra: { lifts, escalators, first_since: list.map((r) => r.debut_indispo.slice(0, 10)).sort()[0] },
        });
      }),
    );
  },
});
