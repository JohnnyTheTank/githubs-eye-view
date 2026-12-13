import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";
import { japanCameraProps, japanCameras, LIVECAM_JP_REPO } from "./_livecam-jp.ts";

export default defineSource({
  id: "japan-river-cameras",
  name: "River and dam cameras in Japan",
  repo: LIVECAM_JP_REPO,
  category: "nature",
  theme: "weather",
  description:
    "A public camera that watches the water level of a river or dam in Japan and was on at the last check (a sample of 8,000 from about 12,000).",
  color: "#4fc3f7",
  license:
    "Public Data License 1.0 for MLIT (出典：国土交通省「川の防災情報」), other operators' own terms; list: unspecified",
  cadence: "daily",
  async collect(ctx) {
    const cams = (await japanCameras(ctx, ["river", "dam"])).filter((c) => !c.country);
    return compact(sampleByKey(cams, MAX_FEATURES, (c) => c.id).map((c) => point(c.lng, c.lat, japanCameraProps(c))));
  },
});
