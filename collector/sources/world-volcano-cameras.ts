import { compact, defineSource, imageUrl, point } from "../lib/define.ts";
import { EAGLE_EYE_REPO, eagleEyeCameras } from "./_open-eagle-eye.ts";

/** Observatories only: USGS (Hawaii, Cascades, Yellowstone), the Alaska Volcano Observatory and GeoNet. */
const OBSERVATORIES = new Set(["volcanoes.usgs.gov", "volcview.wr.usgs.gov", "avo.alaska.edu", "images.geonet.org.nz"]);

/** Cameras whose last picture was weeks to years old on 2026-12-13, although the address still answers. */
const FROZEN = new Set(
  `nz-geonet-ruapehu-ngauruhoe us-puo-o-west-flank-hvo-pwcam us-mokuaweweo-thermal-hvo-mtcam us-puo-o-se-coast-hvo-r3cam
  us-ptcam-kilauea us-hmcam-kilauea us-mammoth-mountain-volcano us-vhp-PGcam us-vhp-PScam us-vhp-SPcam us-mauna-loa-mocam
  us-avo-akunisland-n us-avo-akunisland-w us-avo-aniakchak-pth us-avo-portheiden-e us-avo-aug-mound us-avo-nanwalek-nw
  us-avo-karluk-nw us-avo-katmai-kakn us-avo-nikiski-nw`.split(/\s+/),
);

interface Volcano {
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export default defineSource({
  id: "world-volcano-cameras",
  name: "Volcano cameras (US and New Zealand)",
  repo: EAGLE_EYE_REPO,
  category: "nature",
  theme: "hazards",
  description:
    "A camera of the USGS volcano observatories or of GeoNet. Cameras in Alaska are placed on the volcano they watch.",
  color: "#ff8a65",
  license:
    "Images: USGS and Alaska Volcano Observatory (public domain), GeoNet (CC BY 3.0 NZ); volcano positions: Smithsonian Global Volcanism Program; list and code MIT",
  cadence: "daily",
  async collect(ctx) {
    const cams = (await eagleEyeCameras(ctx, ["volcano"])).filter(
      (c) => OBSERVATORIES.has(new URL(c.url).hostname) && !FROZEN.has(c.id),
    );
    if (cams.length === 0) throw new Error("cameras.json: no volcano cameras of the observatories");
    const { volcanoes } = await ctx.json<{ volcanoes: Volcano[] }>(
      ctx.raw("MiHShih/volcano-pulse-data", "main", "bundle.json"),
    );
    const alaska = new Map(volcanoes.filter((v) => v.country === "United States").map((v) => [v.name, v]));
    const seen = new Set<string>();
    return compact(
      cams.map((c) => {
        // The list has a few cameras twice, under two folders of the same site.
        const code = c.url.replace("/observatories/hvo/cams/", "/cams/");
        if (seen.has(code)) return undefined;
        seen.add(code);
        // "Pavlof [DOL, 1486 ft] - Pavlof": the volcano is named last, and these cameras come without a position.
        const volcano = c.coordinates ? undefined : alaska.get(c.name.split(" - ").at(-1) ?? "");
        return point(c.coordinates?.lng ?? volcano?.lon, c.coordinates?.lat ?? volcano?.lat, {
          title: c.name,
          url: c.url,
          image: imageUrl(c.url),
          key: c.id,
          extra: { volcano: volcano?.name ?? null },
        });
      }),
    );
  },
});
