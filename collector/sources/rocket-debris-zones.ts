import { defineSource, type GeoFeature } from "../lib/define.ts";
import { circleRing, distanceKm, notamCoords, scrubContacts, unwrapRing } from "./_air-space.ts";

/** "17 DEC 02:00 2026" → Date (UTC). */
const parseTime = (s: string) => new Date(`${s} UTC`);

export default defineSource({
  id: "rocket-debris-zones",
  name: "Rocket launch hazard zones",
  repo: "Joey0609/notams",
  category: "transport",
  theme: "space",
  description:
    "An area that aviation notices have closed or flagged because rocket stages may fall there, from this month and last.",
  style: "fill",
  color: "#ff8a1f",
  license: "MIT",
  async collect(ctx) {
    const now = new Date();
    const months = [-1, 0].map((o) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + o, 1)).toISOString().slice(0, 7),
    );
    const out: GeoFeature[] = [];
    const seen = new Set<string>();
    for (const month of months) {
      let d: any;
      try {
        d = await ctx.json(ctx.raw(this.repo, "main", `data/notam_db/${month}.json`));
      } catch (e) {
        if (e instanceof Error && e.message.startsWith("HTTP 404")) continue;
        throw e;
      }
      if (!Array.isArray(d.CODE) || !Array.isArray(d.GEOMETRY)) throw new Error("unexpected notam_db format");
      for (let i = 0; i < d.CODE.length; i++) {
        const geom = String(d.GEOMETRY[i]);
        const key = `${d.CODE[i]} ${geom}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const pts = notamCoords(geom);
        let ring: [number, number][] | undefined;
        if (geom.startsWith("CIRCLE") && pts.length) {
          const km = Number(geom.match(/R=([\d.]+)KM/)?.[1]);
          if (km) ring = circleRing(pts[0][0], pts[0][1], km);
        } else if (pts.length >= 3) ring = unwrapRing(pts);
        if (!ring) continue;
        // A drop zone is at most a few thousand kilometres long; anything larger is a parsing accident.
        if (ring.some((p) => distanceKm(ring[0], p) > 5000)) continue;
        const [from, to] = String(d.TIME[i]).split(" UNTIL ").map(parseTime);
        const raw = String(d.RAWMESSAGE?.[i] ?? "");
        const what = raw.match(/\bE\)\s*([\s\S]*?)(?=\n\s*F\)|\n\s*CREATED|$)/)?.[1] ?? "";
        out.push({
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [ring] },
          properties: {
            title: `Hazard area ${d.CODE[i]}`,
            time: Number.isNaN(from.getTime()) ? undefined : from.toISOString(),
            extra: {
              until: to && !Number.isNaN(to.getTime()) ? to.toISOString().slice(0, 16).replace("T", " ") : null,
              active_or_upcoming: !!to && to.getTime() >= now.getTime(),
              notice: scrubContacts(what).slice(0, 190),
              flight_region: raw.match(/\bA\)\s*([A-Z]{4})/)?.[1] ?? null,
            },
          },
        });
      }
    }
    if (!out.length) throw new Error("no hazard area in this or last month");
    return out;
  },
});
