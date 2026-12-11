/**
 * GradSignal's feeds of Serbian utility and road notices (gradsignal/gradsignal-data). Every location has been
 * matched to OpenStreetMap by the publisher; coordinates in the files are [latitude, longitude].
 */

import type { SourceContext } from "../lib/define.ts";
import { validLonLat } from "../lib/define.ts";

export const GRADSIGNAL_REPO = "gradsignal/gradsignal-data";

export async function gradsignalFeed(ctx: SourceContext, file: string): Promise<any> {
  const d = await ctx.json(ctx.raw(GRADSIGNAL_REPO, "main", `v1/${file}.json`));
  if (!Array.isArray(d.notices) && !Array.isArray(d.stations)) throw new Error(`${file}: unexpected format`);
  if (!(Date.now() - Date.parse(d.generated_at) < 4 * 86_400_000)) throw new Error(`stale: ${d.generated_at}`);
  return d;
}

/** [lon, lat] of a matched street, house range or village; undefined when the publisher found no match. */
export function gradsignalPoint(geo: any): [number, number] | undefined {
  const line = geo?.lines?.[0];
  const p = geo?.points?.[0] ?? line?.[Math.floor(line.length / 2)];
  return p ? validLonLat(p[1], p[0]) : undefined;
}

/** Street names are often published in capitals. */
export function tidy(name: string | null | undefined): string | undefined {
  if (!name) return undefined;
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|[\s.-])\p{L}/gu, (c) => c.toUpperCase());
}
