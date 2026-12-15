import { describe, expect, it } from "vitest";
import {
  type JapanCamera,
  japanCameraProps,
  japanCameras,
  LIVECAM_JP_REPO,
} from "../../collector/sources/_livecam-jp.ts";
import { EAGLE_EYE_REPO, type EagleEyeCamera, eagleEyeCameras } from "../../collector/sources/_open-eagle-eye.ts";
import osmWebcams from "../../collector/sources/osm-webcams.ts";
import { fakeContext, fixture } from "../fake-context.ts";

/** The readers keep a download per address for one run, so every case gets a repository address of its own. */
function context(files: Record<string, string>, run: string) {
  const ctx = fakeContext(Object.fromEntries(Object.entries(files).map(([k, v]) => [`${run}:${k}`, v])));
  return { ...ctx, raw: (repo: string, _branch: string, path: string) => `${run}:${repo}/${path}` };
}

describe("_open-eagle-eye", () => {
  const file = `${EAGLE_EYE_REPO}/cameras.json`;
  const all = fixture("eagle-eye.json");

  it("drops frozen pictures and resellers, and takes New Zealand's live picture", async () => {
    const out = await eagleEyeCameras(context({ [file]: all }, "a"), ["highway", "city", "stadium"]);
    expect(out.map((c) => c.url)).toEqual([
      "https://etraffic.dgt.es/camarasEtraffic/2.jpg",
      "https://www.trafficnz.info/camera/597.jpg",
    ]);
  });

  it("gives each source its own kinds", async () => {
    const out = await eagleEyeCameras(context({ [file]: all }, "b"), ["volcano"]);
    expect(out.map((c) => c.id)).toEqual(["us-kilauea-kwcam"]);
  });

  it("skips cameras that need a key, in both spellings", async () => {
    const [first] = JSON.parse(all) as EagleEyeCamera[];
    const cams = [
      { ...first, id: "open", auth: { required: false } },
      { ...first, id: "flag", auth: true },
      { ...first, id: "object", auth: { required: true } },
    ];
    const out = await eagleEyeCameras(context({ [file]: JSON.stringify(cams) }, "c"), ["highway"]);
    expect(out.map((c) => c.id)).toEqual(["open"]);
  });

  it("reports a changed file", async () => {
    await expect(eagleEyeCameras(context({ [file]: "[]" }, "d"), ["city"])).rejects.toThrow(/unexpected format/);
  });
});

describe("_livecam-jp", () => {
  const cameras = `${LIVECAM_JP_REPO}/data/cameras.json`;
  const status = `${LIVECAM_JP_REPO}/data/status.json`;
  const files = { [cameras]: fixture("livecam-jp.json"), [status]: fixture("livecam-jp-status.json") };

  it("keeps running cameras with a real position", async () => {
    const out = await japanCameras(context(files, "a"), ["river"]);
    expect(out.map((c) => c.id)).toEqual(["curated-catv-cableone-bousai4", "curated-aikan-hosori-ohashi"]);
  });

  it("skips cameras that are not approved or belong to a private person", async () => {
    const [first] = (JSON.parse(files[cameras]) as { cameras: JapanCamera[] }).cameras;
    const cams = [
      { ...first, review: { status: "rejected" } },
      { ...first, operator: "個人（YouTube）" },
    ];
    const ctx = context({ ...files, [cameras]: JSON.stringify({ cameras: cams }) }, "b");
    expect(await japanCameras(ctx, ["river"])).toEqual([]);
  });

  it("offers a picture only where the feed is one, and no name of a YouTube channel", async () => {
    const [still, youtube] = (await japanCameras(context(files, "c"), ["river"])).map(japanCameraProps);
    expect(still.image).toBe("https://www.cableone.ne.jp/~bousai4/img/snap.jpg");
    expect(still.extra?.operator).toContain("ケーブルワン");
    expect(youtube.image).toBeUndefined();
    expect(youtube.extra).toEqual({ operator: null, live_video: "YouTube" });
  });

  it("reports a changed file", async () => {
    await expect(japanCameras(context({ ...files, [status]: "{}" }, "d"), ["river"])).rejects.toThrow(/unexpected/);
  });
});

describe("osm-webcams", () => {
  const cam = (osmID: number, url: string, tags: Record<string, string> = {}) => ({
    osmID,
    lat: 47.12345,
    lon: 11.98765,
    url,
    osmTags: { "contact:webcam": url, operator: "Somebody", ...tags },
    address: { city: "Schwaz", country: "Austria" },
  });

  it("keeps views, without guards, roads, dead links and bare addresses", async () => {
    const out = await osmWebcams.collect(
      fakeContext({
        "wvanderp/WebcamMap/data/webcams.json": JSON.stringify([
          cam(1, "https://webcams.tirol.gv.at/a/cam1.jpg", { name: "Kellerjoch" }),
          cam(2, "https://example.org/old/cam.jpg"),
          cam(3, "https://example.org/dead"),
          cam(4, "http://192.0.2.7:8080/view"),
          cam(5, "https://example.org/yard", { surveillance: "private" }),
          cam(6, "https://traffic.example.org/7"),
        ]),
        "wvanderp/WebcamMap/data/404Index.json": JSON.stringify({ 3: { bad: true } }),
      }),
    );
    expect(out.map((f) => f.properties.title)).toEqual(["Kellerjoch", "Webcam in Schwaz, Austria"]);
    // About a kilometre, and nobody's name (ADR 0008).
    expect(out[0].geometry).toMatchObject({ coordinates: [11.99, 47.12] });
    expect(JSON.stringify(out)).not.toContain("Somebody");
    // A picture on the page only from operators known to keep theirs current.
    expect(out.map((f) => f.properties.image)).toEqual(["https://webcams.tirol.gv.at/a/cam1.jpg", undefined]);
  });
});
