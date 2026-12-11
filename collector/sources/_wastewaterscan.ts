/**
 * Shared reader for meechi3t/wastewater-trends (WastewaterSCAN sewage-plant measurements).
 * Files starting with "_" are not loaded as sources by the collector.
 */
import type { GeoFeature, SourceContext } from "../lib/define.ts";
import { point } from "../lib/define.ts";

export const WASTEWATER_REPO = "meechi3t/wastewater-trends";

/** Only show plants whose latest sample of the pathogen is at most this old. */
const MAX_AGE_DAYS = 21;

let cache: Promise<any> | undefined;

/** data.json is ~23 MB; several layers read it, so download it once per collector run. */
function load(ctx: SourceContext): Promise<any> {
  // Asked on every call, so that every layer records that it reads this file (ADR 0025).
  const url = ctx.raw(WASTEWATER_REPO, "main", "docs/data.json");
  cache ??= ctx.json(url, { maxBytes: 60_000_000 }).catch((e) => {
    cache = undefined;
    throw e;
  });
  return cache;
}

/**
 * One point per treatment plant with the latest level of `pathogen` (a key of data.series[site]).
 * `value` is WastewaterSCAN's level category: 1 = not detected … 6 = very high.
 */
export async function wastewaterLevels(ctx: SourceContext, pathogen: string): Promise<GeoFeature[]> {
  const d = await load(ctx);
  if (!Array.isArray(d?.sites) || typeof d?.series !== "object" || !Array.isArray(d?.meta?.categories)) {
    throw new Error("data.json: unexpected shape");
  }
  const epoch = Date.parse(d.meta.epoch);
  const categories: string[] = d.meta.categories;
  if (!Number.isFinite(epoch)) throw new Error("data.json: no epoch");
  const since = Date.now() - MAX_AGE_DAYS * 86_400_000;
  const out: GeoFeature[] = [];
  for (const site of d.sites) {
    const s = d.series[site.id]?.[pathogen];
    if (!s?.d?.length || !s.c) continue;
    const i = s.d.length - 1;
    const t = epoch + s.d[i] * 86_400_000;
    const cat = s.c[i];
    if (t < since || typeof cat !== "number" || cat < 1) continue;
    const f = point(site.lon, site.lat, {
      title: site.name,
      value: cat,
      label: categories[cat] ?? String(cat),
      time: new Date(t).toISOString(),
      extra: {
        place: site.plant ?? null,
        population_served: site.pop ?? null,
        per_million_pmmov: typeof s.p?.[i] === "number" ? s.p[i] : null,
        copies_per_gram: typeof s.v?.[i] === "number" ? s.v[i] : null,
      },
    });
    if (f) out.push(f);
  }
  return out;
}
