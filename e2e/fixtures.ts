/**
 * What every test shares: a page whose network is closed to everything but the local preview server, and the helpers
 * that read the map's state. Tests import `test` and `expect` from here, not from Playwright.
 */
import { readFileSync } from "node:fs";
import { test as base, expect, type Page } from "@playwright/test";

/** OpenFreeMap's style, reduced to the layers `web/basemap.ts` paints: no tiles, no glyphs, no sprites. */
const BASEMAP_STYLE = {
  version: 8,
  name: "e2e",
  sources: { empty: { type: "geojson", data: { type: "FeatureCollection", features: [] } } },
  layers: [
    // Two of the layers the basemap code recolours, so a repaint can be observed.
    { id: "background", type: "background", paint: { "background-color": "#25334a" } },
    { id: "water", type: "fill", source: "empty", paint: { "fill-color": "#0a1628" } },
  ],
};

/** What Photon answers for any search: Cologne and four more places (test/fixtures/photon-koeln.json). */
const PHOTON = readFileSync(new URL("../test/fixtures/photon-koeln.json", import.meta.url), "utf8");

interface Watch {
  /** Console errors and uncaught exceptions of the page. */
  errors: string[];
  /** Requests that left for another host than the preview server and were answered by a stub. */
  outside: string[];
}

export const test = base.extend<{ watch: Watch }>({
  watch: [
    async ({ page, baseURL }, use) => {
      const watch: Watch = { errors: [], outside: [] };
      page.on("console", (m) => {
        if (m.type() === "error") watch.errors.push(m.text());
      });
      page.on("pageerror", (e) => watch.errors.push(String(e)));
      const local = new URL(baseURL!).origin;
      await page.route(
        (url) => url.origin !== local && url.protocol.startsWith("http"),
        (route) => {
          const url = new URL(route.request().url());
          if (url.hostname === "tiles.openfreemap.org" && url.pathname.startsWith("/styles/")) {
            return route.fulfill({ json: BASEMAP_STYLE });
          }
          if (url.hostname === "photon.komoot.io") {
            return route.fulfill({ contentType: "application/json", body: PHOTON });
          }
          // Nothing else is meant to leave the page: it is noted, and the answer is empty.
          watch.outside.push(url.href);
          return route.fulfill({ status: 204, body: "" });
        },
      );
      await use(watch);
    },
    { auto: true },
  ],
});

export { expect };

/** The part of MapLibre's map the build exposes (VITE_E2E) that the tests read. Functions below run inside the page. */
interface PageMap {
  getLayer(id: string): unknown;
  getPaintProperty(id: string, name: string): unknown;
  getCenter(): { lng: number; lat: number };
  getZoom(): number;
  jumpTo(o: { center: [number, number]; zoom: number }): void;
  project(at: [number, number]): { x: number; y: number };
  queryRenderedFeatures(geometry: undefined, o: { layers: string[] }): { properties: { i: number } }[];
}
declare global {
  interface Window {
    map: PageMap;
  }
}

/** Opens the site and waits until the map and the catalogue are there. */
export async function openSite(page: Page, path = "/") {
  await page.goto(path);
  await page.waitForFunction(() => !!window.map);
  // The header line is written once layers.json is in.
  await expect(page.locator("#updated")).toContainText("layers");
  await expect(page.locator("#map canvas")).toBeVisible();
}

/** How many distinct features of a layer the map draws right now; 0 while the layer is not on the map. */
export function dotsOf(page: Page, layer: string): Promise<number> {
  return page.evaluate((id) => {
    const map = window.map;
    const style = `${id}::core`;
    if (!map.getLayer(style)) return 0;
    return new Set(map.queryRenderedFeatures(undefined, { layers: [style] }).map((f) => f.properties.i)).size;
  }, layer);
}

/** Moves the camera, without animation. */
export function jumpTo(page: Page, center: [number, number], zoom: number) {
  return page.evaluate(([c, z]) => window.map.jumpTo({ center: c as [number, number], zoom: z as number }), [
    center,
    zoom,
  ] as const);
}

/** Where a position is on the page, in CSS pixels. */
export function pagePoint(page: Page, at: [number, number]): Promise<{ x: number; y: number }> {
  return page.evaluate((lngLat) => {
    const p = window.map.project(lngLat);
    const box = document.querySelector("#map canvas")!.getBoundingClientRect();
    return { x: box.left + p.x, y: box.top + p.y };
  }, at);
}

/** A paint property of a basemap layer, e.g. to see that a colour scheme repainted the globe. */
export function paintOf(page: Page, layer: string, property: string): Promise<unknown> {
  return page.evaluate(([l, p]) => window.map.getPaintProperty(l, p), [layer, property]);
}

/** Camera centre and zoom. */
export function cameraOf(page: Page): Promise<{ lng: number; lat: number; zoom: number }> {
  return page.evaluate(() => {
    const map = window.map;
    return { ...map.getCenter(), zoom: map.getZoom() };
  });
}

/** Ticks or unticks a layer in the panel. The checkbox itself is drawn as a dot, so the click goes to its row. */
export function toggle(page: Page, layer: string) {
  return page.locator(`[data-row="${layer}"] label`).click();
}
