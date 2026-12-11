import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "./style.css";
import { THEMES } from "../collector/lib/themes.ts";
import { FEATURED } from "./config.ts";
import { LayerStore } from "./layers.ts";
import type { Catalogue, LayerEntry } from "./lib/catalogue.ts";
import { setupPanel } from "./panel.ts";
import { setupPopups } from "./popup.ts";
import { ago } from "./util.ts";

const STORAGE_KEY = "githubs-eye:layers:v2";
const BASEMAP = "https://tiles.openfreemap.org/styles/dark";
const mobile = window.matchMedia("(max-width: 700px)");

maplibregl.setWorkerUrl(workerUrl);

// ---------- map ----------
const map = new maplibregl.Map({
  container: "map",
  style: BASEMAP,
  center: [15, 25],
  zoom: mobile.matches ? 0.8 : 1.6,
  hash: "view",
  attributionControl: { compact: true },
  maxPitch: 70,
});
// Registered here, before anything is awaited, so the event cannot be missed.
const styleReady = new Promise<void>((resolve) => map.once("style.load", () => resolve()));
if (import.meta.env.DEV) (window as unknown as { map: maplibregl.Map }).map = map;
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.GlobeControl(), "bottom-right");

const panel = document.getElementById("panel")!;

/** Keeps the globe centred in the part of the screen the panel leaves free. */
function fitPadding() {
  const open = !panel.classList.contains("hidden");
  map.setPadding({
    top: 0,
    right: 0,
    left: open && !mobile.matches ? 380 : 0,
    bottom: open && mobile.matches ? panel.offsetHeight : 0,
  });
}

map.on("style.load", () => {
  fitPadding();
  map.setProjection({ type: "globe" });
  map.setSky({
    "sky-color": "#06101f",
    "horizon-color": "#0d2a45",
    "fog-color": "#06101f",
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
  });
  // Push the basemap into the background so the data glows.
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (/place|country|state|capital|city/.test(layer.id)) map.setPaintProperty(layer.id, "text-opacity", 0.55);
    else map.setLayoutProperty(layer.id, "visibility", "none");
  }
});

// ---------- slow rotation until the visitor does something ----------
const spinBtn = document.getElementById("spin") as HTMLButtonElement;
let spinning = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let spinQueued = false;
/**
 * Always deferred: "moveend" also fires while another camera call is interrupting the rotation, and
 * starting a new ease from inside that call recurses until the page hangs.
 */
function queueSpin() {
  if (spinQueued) return;
  spinQueued = true;
  setTimeout(() => {
    spinQueued = false;
    spinStep();
  }, 0);
}
function spinStep() {
  if (!spinning || map.isMoving() || map.getZoom() > 4) return;
  const c = map.getCenter();
  c.lng -= 3;
  map.easeTo({ center: c, duration: 1000, easing: (t: number) => t });
}
/**
 * Gestures only clear the flag: they interrupt the camera by themselves, and calling map.stop() during a
 * mousedown would also cancel the drag that is just starting.
 */
function setSpin(on: boolean) {
  const was = spinning;
  spinning = on;
  spinBtn.setAttribute("aria-pressed", String(on));
  if (on && !was) queueSpin();
}
spinBtn.setAttribute("aria-pressed", String(spinning));
spinBtn.addEventListener("click", () => {
  setSpin(!spinning);
  if (!spinning) map.stop();
});
map.on("moveend", queueSpin);
for (const ev of ["mousedown", "touchstart", "wheel"] as const) {
  map.getCanvasContainer().addEventListener(ev, () => setSpin(false), { passive: true });
}

// ---------- panel visibility ----------
function showPanel(show: boolean) {
  panel.classList.toggle("hidden", !show);
  fitPadding();
}
document.getElementById("collapse")!.addEventListener("click", () => showPanel(false));
document.getElementById("expand")!.addEventListener("click", () => showPanel(true));
if (mobile.matches) panel.classList.add("hidden");
window.addEventListener("resize", fitPadding);

// ---------- boot ----------
/** Links and remembered selections may name a source that is now part of a merged layer. */
function layerIdsFor(ids: string[], layers: LayerEntry[]): string[] {
  const alias = new Map(layers.flatMap((l) => l.sources.map((x) => [x.id, l.id] as const)));
  return [...new Set(ids.map((id) => alias.get(id) ?? id))];
}

function initialLayers(layers: LayerEntry[]): string[] {
  const params = new URLSearchParams(location.search);
  const theme = params.get("theme");
  if (theme && theme in THEMES) return layers.filter((s) => s.theme === theme).map((s) => s.id);
  const list = params.get("layers");
  if (list === "all") return layers.map((s) => s.id);
  if (list) return layerIdsFor(list.split(","), layers);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved)) return layerIdsFor(saved, layers);
  } catch {
    // a broken entry just means: start with the highlights
  }
  return FEATURED;
}

/** A link that opens the map with the same layers and view. */
function shareUrl(store: LayerStore, sources: LayerEntry[]): string {
  const ids = [...store.enabled].sort();
  const same = (other: string[]) => other.length === ids.length && other.every((id) => store.enabled.has(id));
  const withData = (list: LayerEntry[]) => list.filter((s) => s.count > 0).map((s) => s.id);
  const theme = Object.keys(THEMES).find((t) => same(withData(sources.filter((s) => s.theme === t))));
  const query = same(withData(sources)) ? "?layers=all" : theme ? `?theme=${theme}` : `?layers=${ids.join(",")}`;
  return `${location.origin}${location.pathname}${query}${location.hash}`;
}

async function boot() {
  const res = await fetch("data/layers.json", { cache: "no-cache" });
  const catalogue: Catalogue = await res.json();
  const sources = catalogue.layers;
  const store = new LayerStore(map, new Map(sources.map((s) => [s.id, s])), styleReady);
  const withData = sources.filter((s) => s.count > 0);

  const datasets = withData.flatMap((s) => s.sources);
  document.getElementById("repo-count")!.textContent = String(new Set(datasets.map((x) => x.repo)).size);
  document.getElementById("updated")!.textContent =
    `${withData.length} layers · ${datasets.length} datasets · collected ${ago(catalogue.generatedAt)}`;

  setupPanel(sources, store, {
    zoomTo(id) {
      setSpin(false);
      if (mobile.matches) showPanel(false);
      void store.show(id).then(() => {
        const b = store.loaded.get(id)?.bounds;
        if (!b) return;
        // Layers spread over most of the world cannot be framed: show the whole globe instead.
        if (b[1][0] - b[0][0] > 150) map.easeTo({ zoom: 1.6, duration: 1200 });
        else map.fitBounds(b, { padding: 60, maxZoom: 8, duration: 1500 });
      });
    },
  });
  setupPopups(map, store, () => setSpin(false));

  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
    b.addEventListener("click", () => {
      const preset = b.dataset.preset;
      store.only(preset === "all" ? withData.map((s) => s.id) : preset === "none" ? [] : FEATURED);
    });
  }
  const share = document.getElementById("share") as HTMLButtonElement;
  share.addEventListener("click", async () => {
    const url = shareUrl(store, sources);
    try {
      await navigator.clipboard.writeText(url);
      share.textContent = "Copied";
    } catch {
      window.prompt("Copy this link", url);
    }
    setTimeout(() => {
      share.textContent = "Share";
    }, 2000);
  });

  store.set(initialLayers(sources), true);
  // Remember the selection from now on (not the initial one, so a shared link does not overwrite it).
  store.onChange(() => {
    if (!location.search) localStorage.setItem(STORAGE_KEY, JSON.stringify([...store.enabled]));
  });
  queueSpin();
}

boot().catch((e) => {
  console.error(e);
  document.getElementById("updated")!.textContent = "The layer catalogue could not be loaded. Please reload.";
});
