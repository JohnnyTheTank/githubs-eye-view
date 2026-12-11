import { compact, defineSource, pick, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

/** "10/12/2026 07:00 AM" (day first, Perth time, UTC+8) → Date. */
function perth(s: string | undefined): Date | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}) (AM|PM)/.exec(s ?? "");
  if (!m) return undefined;
  const hour = (Number(m[4]) % 12) + (m[6] === "PM" ? 12 : 0);
  return new Date(`${m[3]}-${m[2]}-${m[1]}T${String(hour).padStart(2, "0")}:${m[5]}:00+08:00`);
}

export default defineSource({
  id: "western-australia-outages",
  name: "Power outages in Western Australia",
  repo: "wrignj08/lights-out",
  category: "infrastructure",
  theme: "energy",
  description:
    "An area of Western Power's grid that is without electricity now, or has a planned interruption in the next two days.",
  unit: "customers affected",
  color: "#ffb000",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "data/current.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("current.geojson: no features");
    const now = Date.now();
    return compact(
      (fc.features as any[]).map((f) => {
        const p = f.properties ?? {};
        const ring = f.geometry?.type === "Polygon" ? f.geometry.coordinates[0] : f.geometry?.coordinates?.[0]?.[0];
        if (!ring) return undefined;
        const start = perth(p.OUTAGESTARTTIME);
        // OUTAGETYPE "F" is future (planned) work, "U" an unplanned outage.
        const planned = p.OUTAGETYPE === "F";
        if (!start || start.getTime() > now + 2 * 86_400_000) return undefined;
        // Some records are never closed upstream.
        if (start.getTime() < now - 7 * 86_400_000) return undefined;
        const [lon, lat] = ringCentroid(ring);
        const n = Number(p.NOCUSTOMERSIMPACTED);
        const kind = planned ? "Planned interruption" : "Unplanned outage";
        return point(lon, lat, {
          title: String(p.AFFECTED_AREA ?? kind).replaceAll(",", ", "),
          value: Number.isFinite(n) ? n : undefined,
          label: `${kind}${Number.isFinite(n) ? ` · ${n} customers` : ""}`,
          time: start.toISOString(),
          url: "https://www.westernpower.com.au/outages/",
          extra: pick(
            { kind, start: start.toISOString(), expected_end: perth(p.ESTIMATEDRESTORATIONTIME)?.toISOString() },
            ["kind", "start", "expected_end"],
          ),
        });
      }),
    );
  },
});
