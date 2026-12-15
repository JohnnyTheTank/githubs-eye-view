import { compact, defineSource, imageUrl, point } from "../lib/define.ts";

interface Webcam {
  lat: number;
  lon: number;
  osmID: number;
  osmTags: Record<string, string>;
  address?: { city?: string; state?: string; country?: string };
  url: string;
}

/** Roads have their own layer (road-cameras). */
const ROAD_SITES =
  /traffic|511|verkehr|inforoute|infotraf|asfinag|vegvesen|movilidad|etraffic|informo\.madrid|ristmikud|tripcheck|cotrip|ctroads|wsdot|modot|ncdot|\bm?dot[.j]|hak\.hr|kozut|utinform|drivebc|idrive|eot\.state|chart\.maryland|mto\.gov|uym\.ibb|itinisere|svz-bw/i;

/** Not a camera somebody chose to show: makers' sites, licence-plate readers, stream relays, social and archive pages. */
const NOT_PUBLIC = /flocksafety|tp-link|rtsp\.me|neos360|facebook\.com|web\.archive\.org|\bac-[a-z]+\.fr/i;

/** Values of the surveillance tags that mean a road, or a camera that guards something instead of showing a view. */
const NOT_A_VIEW =
  /traffic|transport|roadway|parking|entrance|building|atm|shop|indoor|private|guard|alpr|flock|street|crossing|construction/i;

/**
 * Operators whose pictures were current when checked in December 2026. Mappers also link many single pictures that
 * are gone or years old; those cameras keep their link only.
 */
const LIVE_PICTURES =
  /(^|\.)(foto-webcam\.eu|webcams\.tirol\.gv\.at|cameras\.allgaeuer\.at|tsftp\.no|bielmonte\.net|webcam-profi\.de|webcam\.hirsch-woelfl\.de|live-image\.panomax\.com|erlebnisberg-altenberg\.de|monterosa2000\.it|oropameteo\.eu|meteobelgium\.net|webcam\.eibenstock\.de|ski-club-carlsfeld\.com)$/i;

export default defineSource({
  id: "osm-webcams",
  name: "Landscape webcams",
  repo: "wvanderp/WebcamMap",
  category: "society",
  theme: "culture",
  description:
    "A webcam that OpenStreetMap knows with a link to its picture or page: mountains, beaches, rivers, towns. Placed to about a kilometre; some links are out of date.",
  color: "#f9a8d4",
  license: "ODbL, © OpenStreetMap contributors; images under their operators' terms; code MIT",
  cadence: "daily",
  async collect(ctx) {
    const cams = await ctx.json<Webcam[]>(ctx.raw(this.repo, "main", "data/webcams.json"));
    const dead = await ctx.json<Record<string, { bad?: boolean }>>(ctx.raw(this.repo, "main", "data/404Index.json"));
    if (!Array.isArray(cams) || !cams[0]?.osmTags) throw new Error("webcams.json: unexpected format");
    return compact(
      cams.map((c) => {
        const tags = c.osmTags;
        // Some entries have several addresses, separated by semicolons.
        const url = String(c.url)
          .split(/;(?=https?:)/)[0]
          .trim();
        const host = URL.canParse(url) ? new URL(url).hostname : "";
        if (!tags["contact:webcam"] || tags.amenity || dead[c.osmID]?.bad) return undefined;
        // A bare address is usually a camera somebody forgot to close.
        if (!/^https?:/.test(url) || /^[\d.]+$/.test(host) || host.startsWith("[")) return undefined;
        if (ROAD_SITES.test(host) || NOT_PUBLIC.test(host)) return undefined;
        if (NOT_A_VIEW.test(`${tags.surveillance ?? ""} ${tags["surveillance:zone"] ?? ""}`)) return undefined;
        const place = [c.address?.city, c.address?.country].filter(Boolean).join(", ");
        // Some cameras stand on private houses: about 1 km precision, and no operator (ADR 0008).
        return point(Math.round(c.lon * 100) / 100, Math.round(c.lat * 100) / 100, {
          title: tags.name ?? (place ? `Webcam in ${place}` : "Webcam"),
          url,
          image: LIVE_PICTURES.test(host) && /\.(jpe?g|png|webp)(\?|$)/i.test(url) ? imageUrl(url) : undefined,
          key: String(c.osmID),
          extra: { place: place || null },
        });
      }),
    );
  },
});
