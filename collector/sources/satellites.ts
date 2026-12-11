import { eciToGeodetic, gstime, json2satrec, propagate } from "satellite.js";
import { defineSource, type GeoFeature, num } from "../lib/define.ts";

const MAX = 3000;
/** Large broadband constellations: thousands of near-identical satellites, so only a sample is drawn. */
const MEGA = /^(STARLINK|ONEWEB|KUIPER|QIANFAN|HULIANWANG|GUOWANG)\b/;
const NOTABLE =
  /^(ISS \(ZARYA\)|CSS \(TIANHE\)|HST$|LANDSAT|SENTINEL|NOAA \d+$|GOES|METEOSAT|TERRA$|AQUA$|SWOT$|ICESAT)/;
const KIND: Record<number, string> = { 0: "Payload", 1: "Debris", 2: "Rocket body" };

export default defineSource({
  id: "satellites",
  name: "Satellites overhead now",
  repo: "netrunner2084/spacetrace-data",
  category: "infrastructure",
  theme: "space",
  description:
    "Where an active satellite is right now (the point on Earth directly below it), computed from the latest CelesTrak orbital elements; mega-constellations are sampled.",
  unit: "km altitude",
  color: "#a0f0ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "catalog.json"));
    const F: string[] = d.fields;
    if (!Array.isArray(F) || !Array.isArray(d.rows)) throw new Error("catalog.json: no fields/rows");
    const col = Object.fromEntries(F.map((f, i) => [f, i])) as Record<string, number>;
    for (const k of ["name", "noradId", "epoch", "meanMotion", "eccentricity", "inclination", "raan"]) {
      if (col[k] === undefined) throw new Error(`catalog.json: missing field ${k}`);
    }
    const get = (r: unknown[], k: string) => r[col[k]];
    const recent = new Date(Date.now() - 60 * 86_400_000).toISOString().slice(0, 10);

    // Priority: notable missions, then anything launched in the last 60 days, then other active payloads
    // (newest first), then every 20th member of the mega-constellations.
    const ranked: { r: unknown[]; rank: number }[] = [];
    let megaSeen = 0;
    for (const r of d.rows as unknown[][]) {
      const name = String(get(r, "name"));
      const launch = String(get(r, "launch") ?? "");
      const payload = get(r, "type") === 0;
      const active = payload && get(r, "status") !== "" && get(r, "status") !== "-";
      let rank: number;
      if (payload && NOTABLE.test(name)) rank = 0;
      else if (payload && launch >= recent) rank = 1;
      else if (active && !MEGA.test(name)) rank = 2;
      else if (active && megaSeen++ % 20 === 0) rank = 3;
      else continue;
      ranked.push({ r, rank });
    }
    ranked.sort(
      (a, b) => a.rank - b.rank || String(get(b.r, "launch") ?? "").localeCompare(String(get(a.r, "launch") ?? "")),
    );

    const now = new Date();
    const gmst = gstime(now);
    const out: GeoFeature[] = [];
    for (const { r } of ranked) {
      if (out.length >= MAX) break;
      try {
        const satrec = json2satrec({
          OBJECT_NAME: String(get(r, "name")),
          OBJECT_ID: String(get(r, "intlId") ?? ""),
          EPOCH: String(get(r, "epoch")),
          MEAN_MOTION: Number(get(r, "meanMotion")),
          ECCENTRICITY: Number(get(r, "eccentricity")),
          INCLINATION: Number(get(r, "inclination")),
          RA_OF_ASC_NODE: Number(get(r, "raan")),
          ARG_OF_PERICENTER: Number(get(r, "argPericenter")),
          MEAN_ANOMALY: Number(get(r, "meanAnomaly")),
          NORAD_CAT_ID: Number(get(r, "noradId")),
          ELEMENT_SET_NO: 999,
          BSTAR: Number(get(r, "bstar") ?? 0),
          MEAN_MOTION_DOT: Number(get(r, "meanMotionDot") ?? 0),
          MEAN_MOTION_DDOT: Number(get(r, "meanMotionDdot") ?? 0),
        });
        const pv = propagate(satrec, now);
        if (!pv || typeof pv.position !== "object") continue;
        const geo = eciToGeodetic(pv.position, gmst);
        const lon = (geo.longitude * 180) / Math.PI;
        const lat = (geo.latitude * 180) / Math.PI;
        const alt = geo.height;
        if (!Number.isFinite(lon) || !Number.isFinite(lat) || !Number.isFinite(alt) || alt < 80) continue;
        const norad = num(get(r, "noradId"));
        out.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [((lon + 540) % 360) - 180, lat] },
          properties: {
            title: String(get(r, "name")),
            value: Math.round(alt),
            label: `${Math.round(alt).toLocaleString("en-US")} km up`,
            time: now.toISOString(),
            url: norad ? `https://celestrak.org/satcat/table-satcat.php?CATNR=${norad}` : undefined,
            extra: {
              norad_id: norad ?? null,
              kind: KIND[get(r, "type") as number] ?? null,
              owner: (get(r, "owner") as string) || null,
              launched: (get(r, "launch") as string) || null,
              inclination_deg: num(get(r, "inclination")) ?? null,
              period_min: num(get(r, "meanMotion"))
                ? Math.round((1440 / Number(get(r, "meanMotion"))) * 10) / 10
                : null,
            },
          },
        });
      } catch {
        // Bad element set: skip this object.
      }
    }
    if (!out.length) throw new Error("satellites: no object could be propagated");
    return out;
  },
});
