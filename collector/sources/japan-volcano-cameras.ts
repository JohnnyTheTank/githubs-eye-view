import { compact, defineSource, point } from "../lib/define.ts";
import { japanCameraProps, japanCameras, LIVECAM_JP_REPO } from "./_livecam-jp.ts";

export default defineSource({
  id: "japan-volcano-cameras",
  name: "Volcano cameras in Japan",
  repo: LIVECAM_JP_REPO,
  category: "nature",
  theme: "hazards",
  description:
    "A camera that watches a volcano in Japan and was on at the last check, most of them run by the Japan Meteorological Agency.",
  color: "#ff7043",
  license:
    "Japanese government standard terms of use 2.0 for JMA (出典：気象庁ホームページ), other operators' own terms; list: unspecified",
  cadence: "daily",
  async collect(ctx) {
    const cams = await japanCameras(ctx, ["volcano"]);
    return compact(cams.filter((c) => !c.country).map((c) => point(c.lng, c.lat, japanCameraProps(c))));
  },
});
