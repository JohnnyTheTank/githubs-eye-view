/** Reader for kotopapa/livecam-jp: Japan's public live cameras, reviewed one by one and checked about every half hour. */
import { type FeatureProps, imageUrl, type SourceContext } from "../lib/define.ts";

export const LIVECAM_JP_REPO = "kotopapa/livecam-jp";

export interface JapanCamera {
  id: string;
  name: string;
  lat: number;
  lng: number;
  coord_accuracy: "exact" | "approx" | "area" | null;
  category: string;
  /** Set for cameras outside Japan. */
  country?: string | null;
  feed: { type: string; url: string };
  operator?: string | null;
  source: { page_url?: string | null };
  review: { status: string };
}

let shared: { url: string; list: Promise<JapanCamera[]> } | undefined;

async function running(ctx: SourceContext, camerasUrl: string, statusUrl: string): Promise<JapanCamera[]> {
  const [{ cameras }, { statuses }] = await Promise.all([
    ctx.json<{ cameras: JapanCamera[] }>(camerasUrl),
    ctx.json<{ statuses: Record<string, { state: string }> }>(statusUrl),
  ]);
  if (!Array.isArray(cameras) || !statuses) throw new Error("cameras.json or status.json: unexpected format");
  return cameras.filter(
    (c) =>
      c.review?.status === "approved" &&
      statuses[c.id]?.state === "ok" &&
      c.coord_accuracy !== "area" &&
      // 個人 = a private individual (ADR 0008).
      !c.operator?.includes("個人"),
  );
}

/** Approved cameras of the given kinds that were on at the last check. The files are downloaded once per run. */
export async function japanCameras(ctx: SourceContext, categories: string[]): Promise<JapanCamera[]> {
  // raw() is called by every source: that is how the collector learns the upstream date.
  const url = ctx.raw(LIVECAM_JP_REPO, "main", "data/cameras.json");
  const statusUrl = ctx.raw(LIVECAM_JP_REPO, "main", "data/status.json");
  if (shared?.url !== url) {
    shared = { url, list: running(ctx, url, statusUrl) };
    shared.list.catch(() => {
      shared = undefined;
    });
  }
  return (await shared.list).filter((c) => categories.includes(c.category));
}

/** What the popup shows of a camera. Only some feeds are a plain picture; the others are reached through their page. */
export function japanCameraProps(c: JapanCamera): FeatureProps {
  const youtube = c.feed.type.startsWith("youtube");
  return {
    title: c.name,
    url: c.source.page_url ?? undefined,
    image: c.feed.type === "still_image" ? imageUrl(c.feed.url) : undefined,
    key: c.id,
    // The operator of a YouTube channel can be a user handle.
    extra: { operator: youtube ? null : (c.operator ?? null), live_video: youtube ? "YouTube" : null },
  };
}
