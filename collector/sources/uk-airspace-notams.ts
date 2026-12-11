import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";
import { circleRing, DOT_KM, notamTime, parseQLine, qSubject, scrubContacts } from "./_air-space.ts";

export default defineSource({
  id: "uk-airspace-notams",
  name: "UK temporary airspace notices",
  repo: "yorkirich/Mirror-of-XContest-UK-Airspace-NOTAMs",
  category: "infrastructure",
  theme: "flights",
  description:
    "A temporary activity in British airspace in force today, such as drones, military exercises, parachuting or firing (NOTAM).",
  unit: "km radius",
  style: "fill",
  color: "#59a6ff",
  license: "unspecified",
  async collect(ctx) {
    let fc: any;
    let day = "";
    for (let back = 0; back < 10 && !fc; back++) {
      day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
      try {
        fc = await ctx.json(ctx.raw(this.repo, "main", `airspace_data/airspace-${day}.geojson`));
      } catch (e) {
        if (!(e instanceof Error && e.message.startsWith("HTTP 404"))) throw e;
      }
    }
    if (!Array.isArray(fc?.features)) throw new Error("no airspace file in the past 10 days");
    const seen = new Set<string>();
    const out: GeoFeature[] = [];
    for (const f of fc.features) {
      for (const d of (f.properties?.descriptions ?? []).flat()) {
        const raw = String(d?.airdescription ?? "");
        const q = parseQLine(raw);
        const id = raw.match(/^\(?([A-Z]\d{4}\/\d{2})/)?.[1];
        if (!q || !id || seen.has(id) || !validLonLat(q.lon, q.lat)) continue;
        const from = notamTime(raw.match(/\bB\)\s*(\d{10})/)?.[1]);
        const to = notamTime(raw.match(/\bC\)\s*(\d{10})/)?.[1]);
        if (to && to.getTime() < Date.now()) continue;
        // Radius 999 means "the whole flight information region": not an area worth drawing.
        if (q.radiusKm > 500) continue;
        seen.add(id);
        const body = raw.match(/\bE\)\s*([\s\S]*?)(?=\s+F\)|$)/)?.[1] ?? "";
        const km = Math.round(q.radiusKm * 10) / 10;
        out.push({
          type: "Feature",
          geometry:
            km < DOT_KM
              ? { type: "Point", coordinates: [q.lon, q.lat] }
              : { type: "Polygon", coordinates: [circleRing(q.lon, q.lat, km)] },
          properties: {
            title: `${qSubject(q.code)} (${id})`,
            value: km,
            label: `${km} km radius`,
            time: from?.toISOString(),
            extra: {
              until: to ? to.toISOString().slice(0, 16).replace("T", " ") : null,
              notice: scrubContacts(body).slice(0, 190),
              max_height: raw.match(/\bG\)\s*([^\n]+)/)?.[1]?.replace(/\)\s*$/, "") ?? null,
            },
          },
        });
      }
    }
    if (!out.length) throw new Error("airspace file without NOTAMs");
    return out;
  },
});
