import { gunzipSync } from "node:zlib";
import { defineSource, type GeoFeature } from "../lib/define.ts";
import { unwrapRing } from "./_air-space.ts";

export default defineSource({
  id: "easa-gnss-regions",
  name: "Airspace with GPS jamming warnings (EASA)",
  repo: "aviationmasters/aviationmasters-gnss-data",
  category: "transport",
  theme: "flights",
  description:
    "A flight information region that the EU aviation safety agency lists as affected by satellite-navigation jamming or spoofing in the past 30 days.",
  style: "fill",
  color: "#ff7b00",
  license: "ODbL-1.0",
  async collect(ctx) {
    const release = `https://github.com/${this.repo}/releases/download/latest`;
    const load = async (name: string) =>
      JSON.parse(gunzipSync(await ctx.bytes(`${release}/${name}.json.gz`)).toString("utf8"));
    const [gnss, outlines] = [await load("gnss-latest"), await load("firs")];
    const easa = gnss.easa;
    if (!Array.isArray(easa?.last30) || !Array.isArray(outlines.firs)) throw new Error("unexpected GNSS release");
    if (Date.now() - Date.parse(easa.date) > 30 * 86_400_000) throw new Error("EASA list is stale");
    // [ICAO code, [flat ring lon, lat, lon, lat …]]
    const rings = new Map<string, number[][]>();
    for (const [icao, parts] of outlines.firs as [string, number[][]][]) rings.set(icao, parts);
    const thisWeek = new Set<string>((easa.last7 ?? []).map((f: any) => f.icao));
    const out: GeoFeature[] = [];
    for (const fir of easa.last30) {
      const parts = (rings.get(fir.icao) ?? []).map((flat) => {
        const ring: [number, number][] = [];
        for (let i = 0; i + 1 < flat.length; i += 2) ring.push([flat[i], flat[i + 1]]);
        return [unwrapRing(ring)];
      });
      if (!parts.length) continue;
      out.push({
        type: "Feature",
        geometry:
          parts.length === 1
            ? { type: "Polygon", coordinates: parts[0] }
            : { type: "MultiPolygon", coordinates: parts },
        properties: {
          title: `${fir.name} flight information region`,
          label: fir.spoofing ? "jamming and spoofing" : "jamming",
          time: easa.date,
          url: "https://www.easa.europa.eu/en/domains/air-operations/global-navigation-satellite-system-outages-and-alterations",
          extra: { fir: fir.icao, spoofing: !!fir.spoofing, also_in_past_7_days: thisWeek.has(fir.icao) },
        },
      });
    }
    if (!out.length) throw new Error("no region matched an outline");
    return out;
  },
});
