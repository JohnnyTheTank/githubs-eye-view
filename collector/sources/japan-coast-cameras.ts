import { compact, defineSource, point } from "../lib/define.ts";
import { japanCameraProps, japanCameras, LIVECAM_JP_REPO } from "./_livecam-jp.ts";

export default defineSource({
  id: "japan-coast-cameras",
  name: "Coast and harbour cameras in Japan",
  repo: LIVECAM_JP_REPO,
  category: "nature",
  theme: "weather",
  description: "A public camera at a beach, coast or harbour in Japan that was on at the last check.",
  color: "#26c6da",
  license:
    "Images under their operators' own terms (prefectures, cities, Japan Coast Guard, TV stations); list: unspecified",
  cadence: "daily",
  async collect(ctx) {
    const cams = await japanCameras(ctx, ["coast", "port"]);
    return compact(cams.filter((c) => !c.country).map((c) => point(c.lng, c.lat, japanCameraProps(c))));
  },
});
