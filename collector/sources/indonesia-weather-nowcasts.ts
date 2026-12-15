import { compact, defineSource, type GeoFeature, num } from "../lib/define.ts";

interface BmkgAlert {
  identifier?: string;
  sent?: string;
  expires?: string;
  event?: string;
  severity?: string;
  headline?: string;
  areaDesc?: string;
  province?: string;
  web?: string;
  polygon?: string | string[];
}

/** Parses CAP "lat,lon lat,lon ..." polygon strings into GeoJSON [lon, lat] rings. */
function parseCapRing(poly: string): [number, number][] | undefined {
  const ring: [number, number][] = [];
  for (const pair of poly.trim().split(/\s+/)) {
    const [latS, lonS] = pair.split(",");
    const lat = num(latS);
    const lon = num(lonS);
    if (lat === undefined || lon === undefined) continue;
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) continue;
    ring.push([lon, lat]);
  }
  if (ring.length < 3) return undefined;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) ring.push(first);
  return ring.length >= 4 ? ring : undefined;
}

export default defineSource({
  id: "indonesia-weather-nowcasts",
  name: "Severe weather nowcasts (Indonesia, BMKG)",
  repo: "RusdiEneri/autoalerts",
  category: "nature",
  theme: "hazards",
  style: "fill",
  description: "An official BMKG 0-to-6-hour severe weather warning area across Indonesia.",
  color: "#f97316",
  license: "BMKG Indonesia CAP warnings; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<BmkgAlert[]>(ctx.raw(this.repo, "main", "data/alerts-history.json"));
    if (!Array.isArray(rows)) throw new Error("Expected array of BMKG alerts");
    const cutoff = new Date(Date.now() - 24 * 3_600_000).toISOString();
    const out: (GeoFeature | undefined)[] = rows.map((a) => {
      if (a.sent && a.sent < cutoff) return undefined;
      const rawPolys = Array.isArray(a.polygon) ? a.polygon : typeof a.polygon === "string" ? [a.polygon] : [];
      const polys = rawPolys.map(parseCapRing).filter((r): r is [number, number][] => r !== undefined);
      if (polys.length === 0) return undefined;
      const title = a.headline || `${a.event || "Severe weather"}${a.province ? ` — ${a.province}` : ""}`;
      return {
        type: "Feature",
        geometry:
          polys.length === 1
            ? { type: "Polygon", coordinates: [polys[0]] }
            : { type: "MultiPolygon", coordinates: polys.map((r) => [r]) },
        properties: {
          title: title.slice(0, 140),
          label: a.severity || a.event,
          time: a.sent,
          url: a.web,
          key: a.identifier,
          extra: {
            event: a.event ?? null,
            province: a.province ?? null,
            severity: a.severity ?? null,
            expires: a.expires ?? null,
          },
        },
      };
    });
    return compact(out);
  },
});
