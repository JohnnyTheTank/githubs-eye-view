import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";

const HAZARD: Record<string, string> = {
  CONVECTIVE: "Thunderstorms",
  ICE: "Icing",
  TURB: "Turbulence",
  "TURB-HI": "High-level turbulence",
  "TURB-LO": "Low-level turbulence",
  IFR: "Low cloud or poor visibility",
  MT_OBSC: "Mountains hidden in cloud",
  "MT OBSC": "Mountains hidden in cloud",
  LLWS: "Low-level wind shear",
  SFC_WIND: "Strong surface wind",
  "SFC WIND": "Strong surface wind",
  ASH: "Volcanic ash",
};

export default defineSource({
  id: "us-sigmets",
  name: "Dangerous flying weather (US)",
  repo: "louisadamian/sigmet-geojson",
  category: "transport",
  theme: "flights",
  description:
    "An area where a SIGMET or AIRMET currently warns pilots of thunderstorms, icing, turbulence or poor visibility.",
  style: "fill",
  color: "#b98bff",
  license: "MIT",
  async collect(ctx) {
    const files = await Promise.all(
      ["sigmets", "airmets"].map((k) => ctx.json(ctx.raw(this.repo, "main", `data/usa_${k}_current.geojson`))),
    );
    const out: GeoFeature[] = [];
    const seen = new Set<string>();
    for (const f of files.flatMap((fc) => fc.features ?? [])) {
      if (f.geometry?.type !== "Polygon") continue;
      // AIRMET coordinates come as strings.
      const ring = f.geometry.coordinates[0].map((c: unknown[]) => validLonLat(c[0], c[1])).filter(Boolean) as [
        number,
        number,
      ][];
      if (ring.length < 3) continue;
      const p = f.properties ?? {};
      const raw = String(p.rawAirSigmet ?? "");
      const code = String(p.hazard ?? "");
      // Freezing-level contours describe the weather, not a danger area. Later forecast hours repeat the first.
      if (!code || /FZLVL/.test(code) || (p.forecastHour ?? 0) > 3) continue;
      const hazard = HAZARD[code] ?? code;
      const until = Date.parse(`${[p.validTimeTo].flat()[0]}Z`);
      if (until < Date.now() - 12 * 3_600_000) continue;
      const key = `${ring[0]}|${hazard}|${ring.length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const [first, last] = [ring[0], ring[ring.length - 1]];
      if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
      out.push({
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [ring] },
        properties: {
          title: hazard,
          time: Number.isNaN(until) ? undefined : new Date(until).toISOString(),
          extra: {
            kind: String(p.airSigmetType ?? "AIRMET"),
            valid_until: Number.isNaN(until) ? null : new Date(until).toISOString().slice(0, 16).replace("T", " "),
            bulletin: raw.replace(/\s+/g, " ").slice(0, 190) || null,
          },
        },
      });
    }
    if (!out.length) throw new Error("sigmet-geojson: no polygons");
    return out;
  },
});
