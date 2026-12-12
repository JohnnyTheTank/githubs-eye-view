/**
 * The static page of every layer (docs/features/layer-pages.md, ADR 0047): plain HTML for search engines, link
 * previews and visitors without JavaScript, written at build time as dist/layer/<id>/index.html. Pure functions, no
 * DOM or Node APIs, so the tests can run them on hostile input. Every text that comes from a source (names,
 * descriptions, repositories, licences, units) goes through `esc`; nothing else is trusted.
 */

import { isOutdated } from "../../collector/lib/manifest.ts";
import { THEMES } from "../../collector/lib/themes.ts";
import { esc } from "../util.ts";
import type { LayerEntry, SourceInfo } from "./catalogue.ts";
import type { Feature } from "./mapdata.ts";

/** The deployed site (ADR 0009), with a trailing slash. Mirrors the canonical link in web/index.html; a test keeps them equal. The build passes its own when `SITE_URL` is set. */
export const SITE = "https://johnnythetank.github.io/githubs-eye-view/";
/** This project's repository, where docs/sources.md and the licence notes live. */
export const PROJECT_REPO = "https://github.com/JohnnyTheTank/githubs-eye-view";
const SITE_NAME = "GitHub's Eye View";
const MAX_SIBLINGS = 8;

/** Layer ids are used as folder names; anything else is not written. */
export const SAFE_ID = /^[a-z0-9][a-z0-9-]*$/;
const SAFE_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/** Where a layer's page lives, relative to the site root. */
export const layerPath = (id: string) => `layer/${id}/`;

/** The `YYYY-MM-DD` of a timestamp, or undefined for anything that is not one. */
export function dayOf(iso: string | null | undefined): string | undefined {
  const t = iso ? Date.parse(iso) : Number.NaN;
  return Number.isNaN(t) ? undefined : new Date(t).toISOString().slice(0, 10);
}

/** The newest upstream date of a layer's sources, as an ISO timestamp. */
export function upstreamOf(layer: Pick<LayerEntry, "sources">): string | null {
  const times = layer.sources
    .map((s) => (s.upstreamAt ? Date.parse(s.upstreamAt) : Number.NaN))
    .filter((t) => !Number.isNaN(t));
  return times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
}

/** Whether the layer's data has not changed upstream for 30 days: every source with a date is outdated. */
export function isStaleLayer(layer: Pick<LayerEntry, "sources">, now: number): boolean {
  const dated = layer.sources.filter((s) => s.upstreamAt);
  return dated.length > 0 && dated.every((s) => isOutdated(s.upstreamAt, now));
}

function* coordinates(value: unknown): Generator<[number, number]> {
  if (!Array.isArray(value)) return;
  if (typeof value[0] === "number") {
    if (typeof value[1] === "number") yield [value[0], value[1]];
    return;
  }
  for (const part of value) yield* coordinates(part);
}

/**
 * The camera that frames a layer, as the `view=` of a hash (`zoom/lat/lon`, docs/features/sharing.md). Mirrors the
 * panel's "zoom to layer": a layer spread over most of the world shows the whole globe, any other is framed with
 * zoom 8 at most. Undefined for a layer without coordinates.
 */
export function layerView(features: Pick<Feature, "geometry">[]): string | undefined {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of features) {
    for (const [x, y] of coordinates(f.geometry?.coordinates)) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      w = Math.min(w, x);
      e = Math.max(e, x);
      s = Math.min(s, y);
      n = Math.max(n, y);
    }
  }
  if (w > e) return undefined;
  if (e - w > 150) return "1.6/20/0";
  const span = Math.max(e - w, (n - s) * 1.6, 0.01);
  // The panel covers part of the screen, so frame for roughly 400 px of world.
  const zoom = Math.min(8, Math.max(1.6, Math.log2(400 / span)));
  const round = (v: number, digits: number) => Number(v.toFixed(digits));
  return `${round(zoom, 1)}/${round((s + n) / 2, 2)}/${round((w + e) / 2, 2)}`;
}

/** The link that opens a layer on the map, relative to a page two levels below the site root. */
export function mapHash(id: string, view?: string): string {
  return `#${view ? `view=${view}&` : ""}layers=${id}`;
}

/** Shortens a text at a word boundary for a meta description. */
export function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2))}…`;
}

/** Text for a `<script type="application/ld+json">`: JSON that cannot end the script element early. */
const jsonForScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export interface PageContext {
  /** Time of the collection run (manifest `generatedAt`). */
  generatedAt: string;
  /** The camera for the link into the map, from `layerView`. */
  view?: string;
  /** Every layer that gets a page, for the links to related layers. */
  layers: LayerEntry[];
  /** For the stale mark; the build time. */
  now: number;
  /** The site's address with a trailing slash; the deployed one if left out. */
  site?: string;
}

function sourceItem(s: SourceInfo, now: number): string {
  const repo = SAFE_REPO.test(s.repo)
    ? `<a href="https://github.com/${esc(s.repo)}" rel="noopener">${esc(s.repo)}</a>`
    : esc(s.repo);
  const upstream = dayOf(s.upstreamAt);
  const facts = [
    ["Licence", s.license ? esc(s.license) : "not reported"],
    s.unit ? ["Value", esc(s.unit)] : undefined,
    ["Features", s.count.toLocaleString("en-US")],
    upstream
      ? [
          "Changed upstream",
          `<time datetime="${upstream}">${upstream}</time>${isOutdated(s.upstreamAt, now) ? " (not for over 30 days)" : ""}`,
        ]
      : undefined,
    s.status === "error" ? ["Last update", "failed, the previous data is kept"] : undefined,
    s.status === "held" ? ["Last update", "held back by a safeguard"] : undefined,
  ].filter((f): f is [string, string] => !!f);
  return `<li>
<h3>${esc(s.name)}</h3>
<p>${repo}</p>
<dl>${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
</li>`;
}

/** Pages for visitors without a saved colour scheme: the script below sets one, this covers no JavaScript. */
const SCHEME_SCRIPT = `(()=>{let s="dark";try{const q=new URLSearchParams(location.search).get("scheme");const c=q==="light"||q==="dark"?q:localStorage.getItem("githubs-eye:scheme");s=c==="light"||(c!=="dark"&&matchMedia("(prefers-color-scheme: light)").matches)?"light":"dark"}catch{}document.documentElement.dataset.scheme=s})()`;

const FAVICON =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='44' fill='%230b0f17' stroke='%2339d0ff' stroke-width='6'/><circle cx='50' cy='50' r='16' fill='%2339d0ff'/></svg>";

/** The page of one layer. */
export function renderLayerPage(layer: LayerEntry, ctx: PageContext): string {
  const site = ctx.site ?? SITE;
  /** The one social image every page shares for now (web/public/og.png). */
  const image = `${site}og.png`;
  const theme = THEMES[layer.theme] ?? { label: layer.theme, icon: "" };
  const upstream = upstreamOf(layer);
  const upstreamDay = dayOf(upstream);
  const collected = dayOf(ctx.generatedAt);
  const stale = isStaleLayer(layer, ctx.now);
  const repos = new Set(layer.sources.map((s) => s.repo));
  const url = `${site}${layerPath(layer.id)}`;
  const title = `${layer.name}: live map and source data · ${SITE_NAME}`;
  const facts = clip(
    `${plural(layer.count, "feature", "features")} from ${plural(repos.size, "GitHub repository", "GitHub repositories")}${
      upstreamDay ? `, changed upstream ${upstreamDay}` : ""
    }.`,
    120,
  );
  const description = clip(`${layer.description} ${facts}`, 200);
  const siblings = ctx.layers
    .filter((l) => l.theme === layer.theme && l.id !== layer.id && SAFE_ID.test(l.id))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, MAX_SIBLINGS);
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: layer.name,
    description: layer.description,
    url,
    keywords: [theme.label, "OSINT", "open data", "GitHub"],
    ...(upstream ? { dateModified: upstream } : {}),
    isBasedOn: [...repos].filter((r) => SAFE_REPO.test(r)).map((r) => `https://github.com/${r}`),
    includedInDataCatalog: { "@type": "DataCatalog", name: SITE_NAME, url: site },
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(`${layer.name} · ${SITE_NAME}`)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A dark globe covered in glowing dots and flight paths">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(`${layer.name} · ${SITE_NAME}`)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
<meta name="color-scheme" content="dark light">
<script>${SCHEME_SCRIPT}</script>
<link rel="stylesheet" href="../layer.css">
<link rel="icon" href="${FAVICON}">
<script type="application/ld+json">${jsonForScript(dataset)}</script>
</head>
<body>
<main>
<p class="crumbs"><a href="../../">${SITE_NAME}</a> · ${theme.icon} ${esc(theme.label)}</p>
<h1>${esc(layer.name)}</h1>
<p class="lead">${esc(layer.description)}</p>
<p><a class="btn" href="../../${mapHash(layer.id, ctx.view)}">Open this layer on the map</a></p>
<dl class="facts">
<dt>Theme</dt><dd>${theme.icon} ${esc(theme.label)}</dd>
<dt>On the map</dt><dd>${plural(layer.count, "feature", "features")}</dd>
<dt>Data changed upstream</dt><dd>${upstreamDay ? `<time datetime="${upstreamDay}">${upstreamDay}</time>${stale ? " (not for over 30 days)" : ""}` : "unknown"}</dd>
<dt>Last collected</dt><dd>${collected ? `<time datetime="${collected}">${collected}</time>` : "unknown"}</dd>
</dl>
<h2>${layer.sources.length > 1 ? `${layer.sources.length} source repositories, merged into one layer` : "Source repository"}</h2>
<ul class="sources">
${layer.sources.map((s) => sourceItem(s, ctx.now)).join("\n")}
</ul>
<p class="note">A licence gives the terms the repository states for its data; where it states none, it is the
licence of the repository, and “unspecified” means it has no licence file. Read
<a href="${PROJECT_REPO}/blob/main/docs/topics/licences-and-attribution.md" rel="noopener">licences and attribution</a>
before reusing the data, and see the <a href="${PROJECT_REPO}/blob/main/docs/sources.md" rel="noopener">source catalogue</a>
for every layer.</p>${
    siblings.length > 0
      ? `
<h2>More in ${theme.icon} ${esc(theme.label)}</h2>
<ul class="more">
${siblings.map((l) => `<li><a href="../${l.id}/">${esc(l.name)}</a></li>`).join("\n")}
</ul>`
      : ""
  }
</main>
<footer><a href="../../">${SITE_NAME}</a>: a daily-updated globe of open-data repositories. <a href="${PROJECT_REPO}" rel="noopener">Source on GitHub</a></footer>
</body>
</html>
`;
}

/** sitemap.xml: the map itself and every layer page. */
export function renderSitemap(
  layers: Pick<LayerEntry, "id" | "sources">[],
  generatedAt: string,
  site: string = SITE,
): string {
  const collected = dayOf(generatedAt);
  const entry = (loc: string, day: string | undefined, priority: string) =>
    `<url><loc>${esc(loc)}</loc>${day ? `<lastmod>${day}</lastmod>` : ""}<priority>${priority}</priority></url>`;
  const pages = layers
    .filter((l) => SAFE_ID.test(l.id))
    .map((l) => entry(`${site}${layerPath(l.id)}`, dayOf(upstreamOf(l)) ?? collected, "0.6"));
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[entry(site, collected, "1.0"), ...pages].join("\n")}
</urlset>
`;
}

/** The two colour blocks of web/style.css (`:root` and `:root[data-scheme="light"]`), so the pages share the tokens. */
export function colourTokens(css: string): { dark: string; light: string } {
  const body = (selector: RegExp) => selector.exec(css)?.[1]?.trim() ?? "";
  return {
    dark: body(/^:root\s*{([^}]*)}/m),
    light: body(/^:root\[data-scheme="light"\]\s*{([^}]*)}/m),
  };
}

/** `@font-face` rules for the self-hosted latin subsets that were built into assets/ (ADR 0021). */
export function fontFaces(assets: string[]): string {
  const faces: [string, number, RegExp][] = [
    ["Space Grotesk", 400, /space-grotesk-latin-400-normal/],
    ["Space Grotesk", 500, /space-grotesk-latin-500-normal/],
    ["Space Grotesk", 700, /space-grotesk-latin-700-normal/],
    ["JetBrains Mono", 400, /jetbrains-mono-latin-400-normal/],
  ];
  return faces
    .flatMap(([family, weight, pattern]) => {
      const file = assets.find((a) => pattern.test(a) && a.endsWith(".woff2"));
      return file
        ? [
            `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};font-display:swap;src:url(../${file}) format("woff2")}`,
          ]
        : [];
    })
    .join("\n");
}

/** dist/layer/layer.css: fonts, the site's colour tokens and the page's own small layout. */
export function layerStyles(tokens: { dark: string; light: string }, assets: string[]): string {
  return `${fontFaces(assets)}
:root{${tokens.dark}}
:root[data-scheme="light"]{${tokens.light}}
@media (prefers-color-scheme: light){:root:not([data-scheme]){${tokens.light}}}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 60% 0,var(--map-glow) 0,var(--bg) 60%) no-repeat var(--bg);color:var(--text);font:16px/1.55 var(--font);min-height:100vh;display:flex;flex-direction:column}
main{width:100%;max-width:46rem;margin:0 auto;padding:2rem 1.25rem 1rem;flex:1}
a{color:var(--accent)}
a:hover{color:var(--accent-hover)}
a:focus-visible,.btn:focus-visible{outline:none;box-shadow:var(--ring)}
h1{font-size:2rem;line-height:1.2;margin:.4rem 0 .6rem;overflow-wrap:anywhere}
h2{font-size:1.15rem;margin:2rem 0 .75rem}
h3{font-size:1rem;font-weight:500;margin:0}
.crumbs,.note,footer,dt{color:var(--muted)}
.crumbs{margin:0;font-size:.9rem}
.crumbs a{text-decoration:none}
.lead{font-size:1.1rem;margin:0 0 1.25rem}
.btn{display:inline-flex;align-items:center;height:var(--h-lg);padding:0 18px;border-radius:999px;border:1px solid var(--accent);background:var(--accent);color:var(--on-accent);font-weight:500;text-decoration:none}
.btn:hover{background:var(--accent-hover);border-color:var(--accent-hover);color:var(--on-accent)}
dl{margin:0}
.facts{display:grid;grid-template-columns:max-content 1fr;gap:.35rem 1.25rem;margin-top:1.5rem;padding:1rem 1.25rem;background:var(--panel);border:1px solid var(--line);border-radius:12px}
.facts dd,.sources dd{margin:0;overflow-wrap:anywhere}
.facts dt,.facts dd{margin:0}
ul{padding:0;margin:0;list-style:none}
.sources li{padding:.9rem 1.25rem;margin:0 0 .75rem;background:var(--panel);border:1px solid var(--line);border-radius:12px}
.sources p{margin:.1rem 0 .5rem;overflow-wrap:anywhere}
.sources dl{display:grid;grid-template-columns:max-content 1fr;gap:.15rem 1rem;font-size:.9rem}
.more{display:flex;flex-wrap:wrap;gap:.5rem}
.more a{display:block;padding:.3rem .8rem;border:1px solid var(--line-strong);border-radius:999px;text-decoration:none;font-size:.9rem}
.more a:hover{background:var(--tint-strong)}
.note{font-size:.85rem}
time{font-family:var(--mono);font-size:.92em}
footer{padding:1.5rem 1.25rem;text-align:center;font-size:.85rem}
@media (max-width:30rem){.facts,.sources dl{grid-template-columns:1fr}h1{font-size:1.6rem}}
`;
}
