/**
 * Atom feeds of what is new on the map (ADR 0048, docs/features/feeds.md): one per layer and one across the layers of
 * the OSINT lens. Pure functions: the build in vite.config.ts reads the data and writes the files.
 *
 * Everything in a feature comes from outside, so every piece of text goes through `text()` or `attr()`.
 */
import { createHash } from "node:crypto";

/** Entries per feed. A feed is a window on the last 36 hours, not an archive. */
export const FEED_CAP = 50;
/** In the overall feed one layer fills at most this many entries, so a busy layer does not push out the others. */
export const NEW_PER_LAYER = 5;

/** What the feeds need of a feature. The map's `Feature` fits. */
export interface FeedFeature {
  geometry: { type: string; coordinates: any };
  properties: Record<string, any> | null;
}

export interface FeedLayer {
  id: string;
  name: string;
  /** In the order of a merged layer's sources, which `_s` on a feature points into. */
  sources: { name: string; repo: string }[];
}

/** One layer with its merged features and the indexes of those that are new (`mergeFeatures`). */
export interface FeedInput {
  layer: FeedLayer;
  features: FeedFeature[];
  fresh: number[];
  /** How many features the layer has; the build passes only the new ones in `features`. Default: `features.length`. */
  count?: number;
}

export interface FeedEntry {
  id: string;
  title: string;
  /** When the collector first saw the feature. */
  at: string;
  /** The item's own page (http or https), if it has one. */
  url?: string;
  /** The map, at the place. */
  map: string;
  summary: string;
  layer: { id: string; name: string };
  /** The event time, for ordering. */
  time: number;
}

export interface FeedOptions {
  /** The site's address without a trailing slash. */
  site: string;
  /** The manifest's `generatedAt`: the feeds' `updated`. */
  generatedAt: string;
}

/** Characters that XML 1.0 forbids, and the ones that reorder text on screen (a link can look like another). */
function allowed(cp: number): boolean {
  if (cp === 0x9 || cp === 0xa || cp === 0xd) return true;
  if (cp < 0x20 || (cp >= 0x7f && cp <= 0x9f) || (cp >= 0xd800 && cp <= 0xdfff) || cp === 0xfffe || cp === 0xffff) {
    return false;
  }
  return !((cp >= 0x202a && cp <= 0x202e) || (cp >= 0x2066 && cp <= 0x2069));
}

/** Third-party text made safe for XML: forbidden characters dropped, markup escaped. */
export function escapeXml(value: unknown): string {
  let out = "";
  // Iterating by code point: a lone surrogate comes out as one character and is dropped.
  for (const ch of String(value ?? "")) {
    if (!allowed(ch.codePointAt(0)!)) continue;
    out +=
      ch === "&"
        ? "&amp;"
        : ch === "<"
          ? "&lt;"
          : ch === ">"
            ? "&gt;"
            : ch === '"'
              ? "&quot;"
              : ch === "'"
                ? "&apos;"
                : ch === "\r"
                  ? "&#13;"
                  : ch;
  }
  return out;
}

/** One line of text: whitespace collapsed, cut at `max` characters. */
export function oneLine(value: unknown, max = 200): string {
  const line = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const chars = Array.from(line);
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : line;
}

/** The address if it is http or https, normalised; anything else (`javascript:`, `data:`, relative) is dropped. */
export function httpUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** The first position of a geometry as [lon, lat]. */
export function firstPosition(geometry: FeedFeature["geometry"]): [number, number] | undefined {
  let at = geometry?.coordinates;
  while (Array.isArray(at) && Array.isArray(at[0])) at = at[0];
  return Array.isArray(at) && Number.isFinite(at[0]) && Number.isFinite(at[1]) ? [at[0], at[1]] : undefined;
}

/** The share link for a place on a layer (docs/features/sharing.md). */
export function mapLink(site: string, layerId: string, geometry: FeedFeature["geometry"]): string {
  const at = firstPosition(geometry);
  const view = at ? `view=${geometry.type === "Point" ? 8 : 6}/${at[1].toFixed(3)}/${at[0].toFixed(3)}&` : "";
  return `${site}/#${view}layers=${layerId}`;
}

/** An id that stays the same from day to day: the source's key, or title and position as the collector compares them. */
function entryId(layerId: string, f: FeedFeature): string {
  const p = f.properties ?? {};
  const at = firstPosition(f.geometry);
  const name = p.key !== undefined ? `key:${p.key}` : `look:${p.title}|${at?.[0]},${at?.[1]}`;
  const hash = createHash("sha256")
    .update(`${p._s ?? 0}|${name}`)
    .digest("hex")
    .slice(0, 20);
  return `urn:githubs-eye-view:${layerId}:${hash}`;
}

const iso = (value: unknown): string | undefined => {
  const t = Date.parse(String(value ?? ""));
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
};

/** The new features of one layer as entries, newest first, without doubles. Features without a usable time are left out. */
export function entriesOf({ layer, features, fresh }: FeedInput, site: string): FeedEntry[] {
  const seen = new Set<string>();
  const entries: FeedEntry[] = [];
  for (const index of fresh) {
    const f = features[index];
    const p = f?.properties;
    const at = iso(p?.firstSeen);
    if (!f || !p || !at) continue;
    const id = entryId(layer.id, f);
    if (seen.has(id)) continue;
    seen.add(id);
    const source = layer.sources[Number(p._s ?? 0)] ?? layer.sources[0];
    const time = iso(p.time);
    const summary = [
      p.label != null ? oneLine(p.label) : "",
      time ? `Time: ${time}` : "",
      `Layer: ${oneLine(layer.name)}`,
      source ? `Source: ${oneLine(source.repo)}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    entries.push({
      id,
      title: oneLine(p.title) || layer.name,
      at,
      url: httpUrl(p.url),
      map: mapLink(site, layer.id, f.geometry),
      summary,
      layer: { id: layer.id, name: layer.name },
      time: time ? Date.parse(time) : 0,
    });
  }
  return newestFirst(entries);
}

/** The newest first: when the collector saw them, then when they happened. A stable order for equal times. */
function newestFirst(entries: FeedEntry[]): FeedEntry[] {
  return entries.sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at) || b.time - a.time || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

const AUTHOR = "<author><name>GitHub's Eye View</name></author>";

function entryXml(e: FeedEntry, prefix: boolean): string {
  const links = e.url
    ? `<link rel="alternate" type="text/html" href="${escapeXml(e.url)}"/>\n    <link rel="related" type="text/html" title="On the map" href="${escapeXml(e.map)}"/>`
    : `<link rel="alternate" type="text/html" href="${escapeXml(e.map)}"/>`;
  return `  <entry>
    <id>${escapeXml(e.id)}</id>
    <title>${escapeXml(prefix ? `${e.layer.name}: ${e.title}` : e.title)}</title>
    ${links}
    <published>${e.at}</published>
    <updated>${e.at}</updated>
    <category term="${escapeXml(e.layer.id)}" label="${escapeXml(e.layer.name)}"/>
    <summary type="text">${escapeXml(e.summary)}</summary>
  </entry>`;
}

function feedXml(opts: {
  site: string;
  path: string;
  id: string;
  title: string;
  subtitle: string;
  home: string;
  updated: string;
  entries: FeedEntry[];
  prefix: boolean;
}): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(opts.id)}</id>
  <title>${escapeXml(opts.title)}</title>
  <subtitle>${escapeXml(opts.subtitle)}</subtitle>
  <updated>${opts.updated}</updated>
  <link rel="self" type="application/atom+xml" href="${escapeXml(`${opts.site}/${opts.path}`)}"/>
  <link rel="alternate" type="text/html" href="${escapeXml(opts.home)}"/>
  <generator uri="https://github.com/JohnnyTheTank/githubs-eye-view">GitHub's Eye View</generator>
  ${AUTHOR}
${opts.entries.map((e) => entryXml(e, opts.prefix)).join("\n")}${opts.entries.length > 0 ? "\n" : ""}</feed>
`;
}

const SUBTITLE = "Features that appeared on the map in the last 36 hours, newest first.";

/** The feed of one layer. */
export function layerFeed(input: FeedInput, { site, generatedAt }: FeedOptions): string {
  const { layer } = input;
  return feedXml({
    site,
    path: `feed/${layer.id}.xml`,
    id: `urn:githubs-eye-view:feed:${layer.id}`,
    title: `${layer.name}: new on GitHub's Eye View`,
    subtitle: `${SUBTITLE} At most ${FEED_CAP}.`,
    home: `${site}/#layers=${layer.id}`,
    updated: iso(generatedAt) ?? new Date(0).toISOString(),
    entries: entriesOf(input, site).slice(0, FEED_CAP),
    prefix: false,
  });
}

/** The newest entries across the given layers, at most NEW_PER_LAYER from each. */
export function newestAcross(inputs: FeedInput[], site: string): FeedEntry[] {
  return newestFirst(inputs.flatMap((i) => entriesOf(i, site).slice(0, NEW_PER_LAYER))).slice(0, FEED_CAP);
}

/** The overall feed: the layers of the OSINT lens. */
export function overallFeed(inputs: FeedInput[], { site, generatedAt }: FeedOptions): string {
  return feedXml({
    site,
    path: "feed/new.xml",
    id: "urn:githubs-eye-view:feed:new",
    title: "New on GitHub's Eye View: OSINT layers",
    subtitle: `${SUBTITLE} The OSINT lens: airspace, sea, conflict, sanctions, internet and crises. At most ${FEED_CAP}, ${NEW_PER_LAYER} per layer.`,
    home: `${site}/#lens=osint&new=1`,
    updated: iso(generatedAt) ?? new Date(0).toISOString(),
    entries: newestAcross(inputs, site),
    prefix: true,
  });
}

/**
 * Every feed of a build, by path below the site: feed/new.xml and feed/<layer>.xml for each layer that has data.
 * `lens` lists the ids of the layers in the overall feed.
 */
export function buildFeeds(inputs: FeedInput[], lens: string[], opts: FeedOptions): Map<string, string> {
  const site = opts.site.replace(/\/+$/, "");
  const options = { ...opts, site };
  const files = new Map<string, string>();
  for (const input of inputs) {
    // The id becomes a file name: only what a layer id is made of.
    if (!/^[a-z0-9-]+$/.test(input.layer.id)) continue;
    if ((input.count ?? input.features.length) > 0) files.set(`feed/${input.layer.id}.xml`, layerFeed(input, options));
  }
  const wanted = new Set(lens);
  files.set(
    "feed/new.xml",
    overallFeed(
      inputs.filter((i) => wanted.has(i.layer.id)),
      options,
    ),
  );
  return files;
}
