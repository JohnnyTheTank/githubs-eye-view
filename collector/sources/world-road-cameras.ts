import { compact, defineSource, imageUrl, MAX_FEATURES, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";
import { EAGLE_EYE_REPO, type EagleEyeCamera, eagleEyeCameras } from "./_open-eagle-eye.ts";

/** Other layers show the roads of these countries. */
const SKIP = new Set(["US", "HK"]);

/** Some operators name a camera only by what it looks at ("Looking Down"); the road is in the location then. */
function title(c: EagleEyeCamera): string {
  const road = c.location?.split(",")[0].trim();
  return road && /^(looking|camera|n\/a)\b/i.test(c.name) ? `${road}: ${c.name}` : c.name;
}

export default defineSource({
  id: "world-road-cameras",
  name: "Road cameras outside the US",
  repo: EAGLE_EYE_REPO,
  category: "transport",
  theme: "transit",
  description:
    "A public traffic camera of a road operator in Canada, Spain, Finland, South Africa, Italy, Britain, Australia, New Zealand or Japan, whose still image worked at the last nightly check.",
  color: "#5eead4",
  license:
    "Images under their operators' terms (DGT, Fintraffic / digitraffic.fi CC BY 4.0, TfL, Traffic Wales, NZTA and others); list and code MIT, places © GeoNames (CC BY 4.0)",
  cadence: "daily",
  async collect(ctx) {
    const cams = (await eagleEyeCameras(ctx, ["highway", "city"])).filter((c) => c.coordinates && !SKIP.has(c.country));
    return compact(
      sampleByKey(cams, MAX_FEATURES, (c) => c.id).map((c) =>
        point(c.coordinates?.lng, c.coordinates?.lat, {
          title: title(c),
          url: c.url,
          image: imageUrl(c.url),
          key: c.id,
          extra: { location: c.location ?? null, country: ctx.gaz.country(c.country)?.name ?? c.country },
        }),
      ),
    );
  },
});
