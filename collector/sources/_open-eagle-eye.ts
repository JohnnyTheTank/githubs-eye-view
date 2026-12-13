/** Reader for stuchapin909/Open-Eagle-Eye: public cameras whose still image its validator fetches every night. */
import type { SourceContext } from "../lib/define.ts";

export const EAGLE_EYE_REPO = "stuchapin909/Open-Eagle-Eye";

export interface EagleEyeCamera {
  id: string;
  name: string;
  category: string;
  city?: string;
  /** ISO 3166 alpha-2. */
  country: string;
  location?: string;
  /** The still image itself. */
  url: string;
  coordinates?: { lat: number; lng: number } | null;
  /** Whether the operator wants a key: a boolean, or an object with `required`. */
  auth?: boolean | { required?: boolean };
}

/**
 * The validator only checks that an image arrives, not that it changes. These providers answered with pictures that
 * were months or years old on 2026-12-13: Singapore (dated archive files) and São Paulo.
 */
const FROZEN_HOSTS = ["images.data.gov.sg", "cameras.cetsp.com.br"];

/** Resellers of other people's cameras; their previews are not ours to show. */
const RESELLERS = ["skylinewebcams.com", "worldlivecamera.com", "webcamgalore.com"];

/** New Zealand's "thumb" files are placeholders from years ago; the live picture has the same name one folder up. */
const livePicture = (url: string) => url.replace("trafficnz.info/camera/thumb/", "trafficnz.info/camera/");

let shared: { url: string; list: Promise<EagleEyeCamera[]> } | undefined;

/** Cameras of the given kinds that need no key and have a picture that changes. The file is downloaded once per run. */
export async function eagleEyeCameras(ctx: SourceContext, categories: string[]): Promise<EagleEyeCamera[]> {
  // raw() is called by every source: that is how the collector learns the upstream date.
  const url = ctx.raw(EAGLE_EYE_REPO, "master", "cameras.json");
  if (shared?.url !== url) {
    shared = { url, list: ctx.json<EagleEyeCamera[]>(url) };
    shared.list.catch(() => {
      shared = undefined;
    });
  }
  const all = await shared.list;
  if (!Array.isArray(all) || !all[0]?.url || !all[0].category) throw new Error("cameras.json: unexpected format");
  return all
    .filter((c) => {
      const host = URL.canParse(c.url) ? new URL(c.url).hostname : "";
      const locked = typeof c.auth === "object" ? c.auth?.required : c.auth;
      return (
        host !== "" &&
        !locked &&
        categories.includes(c.category) &&
        ![...FROZEN_HOSTS, ...RESELLERS].some((h) => host === h || host.endsWith(`.${h}`))
      );
    })
    .map((c) => ({ ...c, url: livePicture(c.url) }));
}
