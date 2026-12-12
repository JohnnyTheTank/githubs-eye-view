import { parseNdjson } from "../lib/csv.ts";
import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Swiss grid LV95 (EPSG:2056) → [lon, lat], swisstopo's approximation formulas (about 1 m). */
function lv95ToLonLat(e: number, n: number): [number, number] {
  const y = (e - 2_600_000) / 1e6;
  const x = (n - 1_200_000) / 1e6;
  const lon = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y ** 3;
  const lat = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.014 * x ** 3;
  return [(lon * 100) / 36, (lat * 100) / 36];
}

export default defineSource({
  id: "swiss-mobile-antennas",
  name: "Swiss mobile phone antennas",
  repo: "mathieumaf/swisscoverage-data",
  category: "infrastructure",
  theme: "internet",
  description:
    "Mobile base stations the Federal Office of Communications OFCOM lists in a block of a few kilometres, re-checked daily (OFCOM open government data).",
  style: "heat",
  unit: "antenna sites",
  color: "#c77dff",
  // The AGPL covers only the repository's scripts; the data is OFCOM's open government data, free to use with attribution.
  license: "OFCOM open government data (attribution required); scripts AGPL-3.0",
  async collect(ctx) {
    const base = "ofcom/mobile-stations";
    const meta = await ctx.json(ctx.raw(this.repo, "main", `${base}/metadata.json`));
    if (!(Date.now() - Date.parse(meta.data_date) < 60 * 86_400_000)) throw new Error(`stale: ${meta.data_date}`);
    const rows = parseNdjson(await ctx.text(ctx.raw(this.repo, "main", `${base}/stations.ndjson`)));
    if (rows.length < 5000) throw new Error(`only ${rows.length} stations`);
    const cells = new Map<string, { lon: number; lat: number; n: number; g5: number }>();
    for (const r of rows) {
      const [e, n] = r.geometry?.coordinates ?? [];
      if (typeof e !== "number" || typeof n !== "number") continue;
      const [lon, lat] = lv95ToLonLat(e, n);
      const key = `${Math.floor(lon / 0.06)}|${Math.floor(lat / 0.04)}`;
      const c = cells.get(key) ?? { lon: 0, lat: 0, n: 0, g5: 0 };
      c.lon += lon;
      c.lat += lat;
      c.n++;
      if (/5G/.test(String(r.properties?.techno_en))) c.g5++;
      cells.set(key, c);
    }
    const out: GeoFeature[] = [];
    for (const c of cells.values()) {
      const f = point(Math.round((c.lon / c.n) * 1e4) / 1e4, Math.round((c.lat / c.n) * 1e4) / 1e4, {
        title: "Mobile antennas, Switzerland",
        value: c.n,
        label: `${c.n} site${c.n === 1 ? "" : "s"}`,
        time: meta.data_date,
        url: "https://map.geo.admin.ch/?layers=ch.bakom.standorte-mobilfunkanlagen",
        extra: { with_5g: c.g5 },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
