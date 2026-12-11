import { defineSource, type GeoFeature } from "../lib/define.ts";
import { areaGeometry, extent, scrubContacts } from "./_air-space.ts";

/** One GeoJSON file per Russian NOTAM series; these carry airspace notices. */
const SERIES = ["A", "C", "E", "G", "H", "J", "K", "L", "N", "P", "Q", "U", "V", "W", "X", "Y", "Z"];
const CLOSURE = /^\s*(TEMPO |FLT )?(AIRSPACE (IS )?CLSD|RESTRICTED AREA|DANGER AREA)/;

export default defineSource({
  id: "russia-airspace-closures",
  name: "Russian airspace closures",
  repo: "havardgulldahl/notams",
  category: "infrastructure",
  theme: "flights",
  description:
    "An area of airspace that Russian aviation notices (NOTAMs) currently close or restrict, for example around drone alerts, firing ranges or launches.",
  unit: "km radius",
  style: "fill",
  color: "#ff4d4d",
  license: "GPL-3.0",
  async collect(ctx) {
    const now = Date.now();
    const files = await Promise.all(SERIES.map((s) => ctx.json(ctx.raw(this.repo, "main", `docs/${s}.geojson`))));
    const seen = new Set<string>();
    const out: GeoFeature[] = [];
    for (const f of files.flatMap((fc) => fc.features ?? [])) {
      const ring = f.geometry?.type === "Polygon" ? f.geometry.coordinates[0] : undefined;
      const text: string = f.properties?.text ?? "";
      const body = text.replace(/^From:.*\n\s*To:.*\n/, "");
      if (!ring?.length || !CLOSURE.test(body)) continue;
      const from = Date.parse((text.match(/From: (\S+ \S+)/)?.[1] ?? "").replace(" ", "T"));
      const to = Date.parse((text.match(/To: (\S+ \S+)/)?.[1] ?? "").replace(" ", "T"));
      // In force now or starting within two days.
      if (!(to >= now) || !(from <= now + 2 * 86_400_000)) continue;
      const id = String(f.properties.title).split(" ")[0];
      if (seen.has(id)) continue;
      seen.add(id);
      const place = String(f.properties.title).split(" for ")[1];
      const radius = Math.round(extent(ring).radiusKm * 10) / 10;
      out.push({
        type: "Feature",
        geometry: areaGeometry(ring),
        properties: {
          title: place && place !== "None" ? `${id} near ${place}` : `Notice ${id}`,
          value: radius,
          label: `${Math.round(radius)} km radius`,
          time: new Date(from).toISOString(),
          extra: {
            until: new Date(to).toISOString().slice(0, 16).replace("T", " "),
            notice: scrubContacts(body).slice(0, 190),
          },
        },
      });
    }
    if (!out.length) throw new Error("notams: no current closure found");
    return out.sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0)).slice(0, 3000);
  },
});
