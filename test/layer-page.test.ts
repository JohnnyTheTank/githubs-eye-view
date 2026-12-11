import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import type { Manifest } from "../web/config.ts";
import { type LayerEntry, planLayers } from "../web/lib/catalogue.ts";
import {
  clip,
  colourTokens,
  fontFaces,
  isStaleLayer,
  layerStyles,
  layerView,
  mapHash,
  renderLayerPage,
  renderSitemap,
  SITE,
  upstreamOf,
} from "../web/lib/layer-page.ts";

const NOW = Date.parse("2026-12-11T12:00:00Z");

const layer = (over: Partial<LayerEntry> = {}): LayerEntry => ({
  id: "bear-sightings",
  name: "Bear sightings",
  theme: "wildlife",
  category: "nature",
  description: "Where bears were seen.",
  style: "point",
  count: 1234,
  sources: [
    {
      id: "japan-bear-sightings",
      name: "Bears in Japan",
      repo: "owner/bears",
      unit: "bears",
      license: "MIT",
      count: 1234,
      status: "ok",
      updatedAt: "2026-12-11T09:00:00Z",
      upstreamAt: "2026-12-10T05:00:00Z",
    },
  ],
  ...over,
});

const ctx = (over = {}) => ({ generatedAt: "2026-12-11T09:17:33Z", layers: [layer()], now: NOW, ...over });

describe("layer page", () => {
  const html = renderLayerPage(layer(), ctx({ view: "5/38/139" }));

  it("names itself, with the canonical URL, Open Graph and Twitter tags", () => {
    const url = `${SITE}layer/bear-sightings/`;
    expect(html).toContain("<title>Bear sightings: live map and source data · GitHub&#39;s Eye View</title>");
    expect(html).toContain(`<link rel="canonical" href="${url}">`);
    expect(html).toContain(`<meta property="og:url" content="${url}">`);
    expect(html).toContain(`<meta property="og:image" content="${SITE}og.png">`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain(
      '<meta name="description" content="Where bears were seen. 1,234 features from 1 GitHub repository',
    );
  });

  it("shows count, upstream date, theme, repository and licence", () => {
    expect(html).toContain("1,234 features");
    expect(html).toContain('<time datetime="2026-12-10">2026-12-10</time>');
    expect(html).toContain("Wildlife");
    expect(html).toContain('<a href="https://github.com/owner/bears" rel="noopener">owner/bears</a>');
    expect(html).toContain("<dd>MIT</dd>");
  });

  it("links into the map with a view and the layer", () => {
    expect(html).toContain('href="../../#view=5/38/139&layers=bear-sightings"');
    expect(mapHash("x")).toBe("#layers=x");
  });

  it("needs no JavaScript and loads nothing from other hosts", () => {
    expect(html).not.toMatch(/<script[^>]*\ssrc=/);
    expect(html).not.toMatch(/(?:src|href)="https?:\/\/(?!github\.com|johnnythetank\.github\.io)/);
    expect(html.length).toBeLessThan(7000);
  });

  it("escapes every text that comes from a source", () => {
    const bad = `<img src=x onerror=alert(1)>"'&`;
    const evil = layer({
      name: bad,
      description: bad,
      sources: [
        {
          ...layer().sources[0],
          name: bad,
          repo: bad,
          unit: bad,
          license: bad,
          status: "ok",
        },
        { ...layer().sources[0], repo: "javascript:alert(1)//x", license: "</script><script>alert(2)</script>" },
      ],
    });
    const out = renderLayerPage(evil, ctx({ layers: [evil, layer({ id: "b", name: bad })] }));
    expect(out).not.toContain("<img");
    expect(out).not.toContain("<script>alert");
    expect(out).toContain("&#60;img src=x onerror=alert(1)&#62;");
    // The two scripts are ours: the colour scheme and the JSON-LD.
    expect(out.match(/<script/g)).toHaveLength(2);
    expect(out).not.toContain('href="javascript:');
    const ld = /<script type="application\/ld\+json">(.*)<\/script>/.exec(out)?.[1] ?? "";
    expect(JSON.parse(ld).name).toBe(bad);
  });

  it("marks a layer whose data has not changed upstream for 30 days", () => {
    const old = layer({ sources: [{ ...layer().sources[0], upstreamAt: "2026-10-01T00:00:00Z" }] });
    expect(isStaleLayer(old, NOW)).toBe(true);
    expect(isStaleLayer(layer(), NOW)).toBe(false);
    expect(renderLayerPage(old, ctx())).toContain("not for over 30 days");
    expect(html).not.toContain("not for over 30 days");
  });

  it("lists every source of a merged layer and takes the newest upstream date", () => {
    const merged = layer({
      sources: [
        layer().sources[0],
        {
          ...layer().sources[0],
          id: "b",
          name: "Bears near Fuji",
          repo: "other/fuji",
          upstreamAt: "2026-12-11T01:00:00Z",
        },
      ],
    });
    expect(upstreamOf(merged)).toBe("2026-12-11T01:00:00.000Z");
    const out = renderLayerPage(merged, ctx());
    expect(out).toContain("2 source repositories, merged into one layer");
    expect(out).toContain("other/fuji");
  });

  it("links up to eight related layers of the same theme, and never itself", () => {
    const others = Array.from({ length: 12 }, (_, i) => layer({ id: `w${i}`, name: `Wild ${i}`, count: i + 1 }));
    const out = renderLayerPage(layer(), ctx({ layers: [layer(), ...others, layer({ id: "q", theme: "space" })] }));
    const links = out.match(/<li><a href="\.\.\/[a-z0-9-]+\/">/g) ?? [];
    expect(links).toHaveLength(8);
    expect(out).toContain('href="../w11/"');
    expect(out).not.toContain('href="../w0/"');
    expect(out).not.toContain('href="../bear-sightings/"');
    expect(out).not.toContain('href="../q/"');
  });
});

describe("another site address", () => {
  it("is used for the canonical link, the image and the sitemap", () => {
    const site = "https://example.test/eye/";
    const out = renderLayerPage(layer(), ctx({ site }));
    expect(out).toContain(`<link rel="canonical" href="${site}layer/bear-sightings/">`);
    expect(out).toContain(`content="${site}og.png"`);
    expect(out).not.toContain("johnnythetank");
    expect(renderSitemap([layer()], "2026-12-11T09:00:00Z", site)).not.toContain("johnnythetank");
  });
});

describe("layerView", () => {
  const point = (lon: number, lat: number) => ({ geometry: { type: "Point", coordinates: [lon, lat] } });

  it("frames a regional layer and shows the whole globe for a worldwide one", () => {
    expect(layerView([point(130, 30), point(145, 45)])).toBe("4.1/37.5/137.5");
    expect(layerView([point(-120, 10), point(100, -20)])).toBe("1.6/20/0");
  });

  it("zooms in on a single place, but not past 8", () => {
    expect(layerView([point(8.54, 47.37)])).toBe("8/47.37/8.54");
  });

  it("reads lines and polygons, and survives layers without coordinates", () => {
    const line = {
      geometry: {
        type: "LineString",
        coordinates: [
          [0, 0],
          [10, 10],
        ],
      },
    };
    const poly = {
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [20, 20],
            [30, 20],
            [30, 30],
            [20, 20],
          ],
        ],
      },
    };
    expect(layerView([line, poly])).toBe("3.1/15/15");
    expect(layerView([])).toBeUndefined();
    expect(layerView([{ geometry: { type: "Point", coordinates: [] } }])).toBeUndefined();
  });
});

describe("sitemap", () => {
  it("names the map and each layer, with the last upstream day", () => {
    const xml = renderSitemap(
      [layer(), layer({ id: "x-1", sources: [] }), layer({ id: "../evil" })],
      "2026-12-11T09:00:00Z",
    );
    expect(xml).toContain(`<loc>${SITE}</loc><lastmod>2026-12-11</lastmod>`);
    expect(xml).toContain(`<loc>${SITE}layer/bear-sightings/</loc><lastmod>2026-12-10</lastmod>`);
    expect(xml).toContain(`<loc>${SITE}layer/x-1/</loc><lastmod>2026-12-11</lastmod>`);
    expect(xml).not.toContain("evil");
  });
});

describe("shared look", () => {
  const css = readFileSync("web/style.css", "utf8");

  it("takes both colour schemes from web/style.css", () => {
    const tokens = colourTokens(css);
    expect(tokens.dark).toContain("--accent: #39d0ff");
    expect(tokens.light).toContain("--accent: #076b94");
    expect(tokens.dark).not.toContain("--accent: #076b94");
    const out = layerStyles(tokens, []);
    expect(out).toContain(':root[data-scheme="light"]{');
    expect(out).toContain("@media (prefers-color-scheme: light){:root:not([data-scheme]){");
  });

  it("points the fonts at the built files", () => {
    const faces = fontFaces([
      "assets/space-grotesk-latin-400-normal-AbC.woff2",
      "assets/space-grotesk-latin-ext-400-normal-xyz.woff2",
      "assets/space-grotesk-latin-700-normal-Def.woff2",
      "assets/jetbrains-mono-latin-400-normal-Ghi.woff2",
      "assets/space-grotesk-latin-400-normal-AbC.woff",
    ]);
    expect(faces).toContain("url(../assets/space-grotesk-latin-400-normal-AbC.woff2)");
    expect(faces).toContain("url(../assets/jetbrains-mono-latin-400-normal-Ghi.woff2)");
    expect(faces).not.toContain("latin-ext");
    expect(faces.match(/@font-face/g)).toHaveLength(3);
  });

  it("uses the same address as the map's own page", () => {
    expect(readFileSync("web/index.html", "utf8")).toContain(`<link rel="canonical" href="${SITE}" />`);
    expect(readFileSync("web/public/robots.txt", "utf8")).toContain(`Sitemap: ${SITE}sitemap.xml`);
  });
});

describe("clip", () => {
  it("cuts at a word and leaves short text alone", () => {
    expect(clip("one two three four", 10)).toBe("one two…");
    expect(clip("  short \n text ", 50)).toBe("short text");
  });
});

describe("every real layer", () => {
  it.skipIf(!existsSync("data/manifest.json"))("gets a small, valid page", () => {
    const manifest: Manifest = JSON.parse(readFileSync("data/manifest.json", "utf8"));
    const layers = planLayers(manifest, GROUPS).filter((l) => l.count > 0);
    expect(layers.length).toBeGreaterThan(100);
    const ids = new Set<string>();
    let total = 0;
    for (const l of layers) {
      const out = renderLayerPage(l, { generatedAt: manifest.generatedAt, layers, now: NOW });
      total += out.length;
      expect(ids.has(l.id), l.id).toBe(false);
      ids.add(l.id);
      expect(out, l.id).toContain(`layers=${l.id}`);
      expect(out.length, l.id).toBeLessThan(25_000);
      expect(out.match(/<script/g), l.id).toHaveLength(2);
    }
    // ADR 0030: the site is close to GitHub Pages' 1 GB; the pages must stay a small part of it.
    expect(total / layers.length).toBeLessThan(8000);
  });
});
