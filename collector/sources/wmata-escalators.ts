import { parseCsv, tailCsv } from "../lib/csv.ts";
import { defineSource, type GeoFeature } from "../lib/define.ts";

/**
 * WMATA station code → [lon, lat]. Generated once from DC Open Data "Metro Stations (Regional)"
 * (maps2.dcgis.dc.gov … Transportation_Rail_Bus_WebMercator/MapServer/51), where TRAININFO_URL carries the code.
 * Transfer stations have two codes at the same place (A01/C01, B01/F01, D03/F03, B06/E06).
 */
const STATIONS: Record<string, [number, number]> = {
  A01: [-77.02808, 38.89832],
  A02: [-77.0397, 38.90321],
  A03: [-77.04342, 38.90961],
  A04: [-77.05242, 38.92509],
  A05: [-77.05804, 38.93477],
  A06: [-77.06299, 38.94327],
  A07: [-77.07959, 38.94886],
  A08: [-77.085, 38.95949],
  A09: [-77.09413, 38.9844],
  A10: [-77.09695, 39.00006],
  A11: [-77.10385, 39.02928],
  A12: [-77.11283, 39.04816],
  A13: [-77.12082, 39.06248],
  A14: [-77.14613, 39.08433],
  A15: [-77.16463, 39.11994],
  B01: [-77.02192, 38.89832],
  B02: [-77.01664, 38.8961],
  B03: [-77.00742, 38.89777],
  B04: [-76.99594, 38.92107],
  B05: [-76.99454, 38.93322],
  B06: [-77.00221, 38.95185],
  B07: [-77.01818, 38.97609],
  B08: [-77.03102, 38.99396],
  B09: [-77.04292, 39.01496],
  B10: [-77.05011, 39.03753],
  B11: [-77.05356, 39.06179],
  B35: [-77.00302, 38.90702],
  C01: [-77.02808, 38.89832],
  C02: [-77.03364, 38.90134],
  C03: [-77.0407, 38.90132],
  C04: [-77.05028, 38.90071],
  C05: [-77.07091, 38.89599],
  C06: [-77.06281, 38.88469],
  C07: [-77.05372, 38.86947],
  C08: [-77.05954, 38.86189],
  C09: [-77.05029, 38.85791],
  C10: [-77.04404, 38.85342],
  C11: [-77.04641, 38.83401],
  C12: [-77.05367, 38.81415],
  C13: [-77.06081, 38.80659],
  C14: [-77.07088, 38.80043],
  C15: [-77.07521, 38.79392],
  D01: [-77.02813, 38.89319],
  D02: [-77.02807, 38.88803],
  D03: [-77.02191, 38.88485],
  D04: [-77.01587, 38.88508],
  D05: [-77.00514, 38.88507],
  D06: [-76.996, 38.88463],
  D07: [-76.9855, 38.88127],
  D08: [-76.97709, 38.88672],
  D09: [-76.94675, 38.8992],
  D10: [-76.93526, 38.90819],
  D11: [-76.91663, 38.91664],
  D12: [-76.8912, 38.93351],
  D13: [-76.87184, 38.94779],
  E01: [-77.02192, 38.90644],
  E02: [-77.02191, 38.91348],
  E03: [-77.0275, 38.91701],
  E04: [-77.03255, 38.92785],
  E05: [-77.02346, 38.93744],
  E06: [-77.00221, 38.95185],
  E07: [-76.96958, 38.95505],
  E08: [-76.95588, 38.96539],
  E09: [-76.92813, 38.97864],
  E10: [-76.91106, 39.01115],
  F01: [-77.02192, 38.89832],
  F02: [-77.02192, 38.89367],
  F03: [-77.02191, 38.88485],
  F04: [-77.01751, 38.87647],
  F05: [-77.00509, 38.87649],
  F06: [-76.99537, 38.86297],
  F07: [-76.98851, 38.84567],
  F08: [-76.97506, 38.84109],
  F09: [-76.95626, 38.85131],
  F10: [-76.93187, 38.84397],
  F11: [-76.91147, 38.82645],
  G01: [-76.93837, 38.89098],
  G02: [-76.91181, 38.88947],
  G03: [-76.89411, 38.88676],
  G04: [-76.86808, 38.89384],
  G05: [-76.84455, 38.90061],
  J02: [-77.12911, 38.79932],
  J03: [-77.16797, 38.76653],
  K01: [-77.08713, 38.89018],
  K02: [-77.0954, 38.88671],
  K03: [-77.10298, 38.88337],
  K04: [-77.11317, 38.88219],
  K05: [-77.15689, 38.88596],
  K06: [-77.1891, 38.90079],
  K07: [-77.22716, 38.88363],
  K08: [-77.27262, 38.87761],
  N01: [-77.21008, 38.92453],
  N02: [-77.22172, 38.92068],
  N03: [-77.23388, 38.92096],
  N04: [-77.24156, 38.92896],
  N06: [-77.34006, 38.94774],
  N07: [-77.36019, 38.95278],
  N08: [-77.38518, 38.95283],
  N09: [-77.4153, 38.96077],
  N10: [-77.44815, 38.95579],
  N11: [-77.46069, 38.99205],
  N12: [-77.49154, 39.00529],
};

export default defineSource({
  id: "wmata-escalators",
  name: "Washington Metro escalator outages",
  repo: "CetiAlphaFive/wmata-escalators",
  category: "transport",
  theme: "transit",
  description: "A Washington DC Metro station with escalators out of service in the latest hourly snapshot.",
  unit: "escalators out",
  color: "#ff4d6d",
  license: "unspecified",
  async collect(ctx) {
    // ~17 MB of hourly snapshots, oldest first: the tail holds the latest one (≈ 30 rows).
    const text = await ctx.text(ctx.raw(this.repo, "main", "data/escalator_outages.csv"));
    const rows = parseCsv(tailCsv(text, 500));
    if (!rows.length || !("snapshot_ts" in rows[0])) throw new Error("escalator_outages.csv: unexpected columns");
    const latest =
      rows
        .map((r) => r.snapshot_ts)
        .sort()
        .at(-1) ?? "";
    // Grouped by location, so both platforms' codes of a transfer station make one dot.
    const byStation = new Map<string, typeof rows>();
    for (const r of rows) {
      if (r.snapshot_ts !== latest || !STATIONS[r.StationCode]) continue;
      const key = STATIONS[r.StationCode].join(",");
      const list = byStation.get(key) ?? [];
      list.push(r);
      byStation.set(key, list);
    }
    const out: GeoFeature[] = [];
    for (const list of byStation.values()) {
      const codes = [...new Set(list.map((r) => r.StationCode))];
      const c = STATIONS[codes[0]];
      const code = codes.join("/");
      const name = list.map((r) => r.StationName.split(",")[0]).find(Boolean) ?? code;
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: c },
        properties: {
          title: `${name} (${code})`,
          value: list.length,
          label: `${list.length} escalator${list.length === 1 ? "" : "s"} out`,
          time: latest,
          extra: Object.fromEntries(
            list
              .slice(0, 8)
              .map((r) => [
                r.UnitName,
                `${r.SymptomDescription}: ${r.LocationDescription}${r.EstimatedReturnToService ? ` (back ${r.EstimatedReturnToService.slice(0, 10)})` : ""}`,
              ]),
          ),
        },
      });
    }
    return out;
  },
});
