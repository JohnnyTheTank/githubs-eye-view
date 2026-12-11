import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";
import { notamTime, parseQLine, qSubject, scrubContacts, tally } from "./_air-space.ts";

export default defineSource({
  id: "korea-notams",
  name: "Korean aviation notices",
  repo: "gdoomin/notam-json",
  category: "infrastructure",
  theme: "flights",
  description:
    "A place in South Korea's flight region with notices to pilots (NOTAMs) in force, such as closures, outages or exercises.",
  unit: "notices",
  color: "#ff9ad5",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json(ctx.raw(this.repo, "main", "notam-latest.json"));
    if (!Array.isArray(list)) throw new Error("notam-latest.json: not an array");
    const now = Date.now();
    const places = new Map<
      string,
      { lon: number; lat: number; items: { id: string; code: string; text: string; icao: string }[] }
    >();
    for (const n of list) {
      const raw = String(n.content ?? "");
      const to = notamTime(raw.match(/\bC\)\s*(\d{10})/)?.[1]);
      const c = validLonLat(n.lng, n.lat);
      if (!c || (to && to.getTime() < now)) continue;
      const key = `${c[0].toFixed(2)},${c[1].toFixed(2)}`;
      const p = places.get(key) ?? { lon: c[0], lat: c[1], items: [] };
      p.items.push({
        id: String(n.notam_id),
        code: parseQLine(raw)?.code ?? "QXXXX",
        text: scrubContacts(raw.match(/\bE\)\s*([\s\S]*?)(?=\n\s*F\)|\)\s*$|$)/)?.[1] ?? ""),
        icao: raw.match(/\bA\)\s*([A-Z]{4})/)?.[1] ?? "",
      });
      places.set(key, p);
    }
    if (!places.size) throw new Error("notam-latest.json: no current notice");
    const out: GeoFeature[] = [];
    for (const p of places.values()) {
      const ap = ctx.gaz.airport(p.items[0].icao);
      const near = ap && Math.abs(ap.lon - p.lon) < 0.15 && Math.abs(ap.lat - p.lat) < 0.15;
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: {
          title: near ? ap.name : `Notices at ${p.lat.toFixed(2)}° N, ${p.lon.toFixed(2)}° E`,
          value: p.items.length,
          label: `${p.items.length} notice${p.items.length === 1 ? "" : "s"}`,
          extra: {
            subjects: tally(p.items.map((i) => qSubject(i.code)))
              .slice(0, 4)
              .map(([s, c]) => `${s} ${c}`)
              .join(", "),
            first: `${p.items[0].id}: ${p.items[0].text.slice(0, 180)}`,
          },
        },
      });
    }
    return out;
  },
});
