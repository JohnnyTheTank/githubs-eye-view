import * as maplibregl from "maplibre-gl";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "./style.css";
import { styleBasemap } from "./basemap.ts";
import { FEATURED } from "./config.ts";
import { type Here, setupHere } from "./here.ts";
import { LayerStore } from "./layers.ts";
import { type Area, areaIn, areaParam } from "./lib/area.ts";
import type { Catalogue, LayerEntry } from "./lib/catalogue.ts";
import { fullViewUrl, isEmbed } from "./lib/embed.ts";
import { greetsWithTour, TOUR_SEEN_KEY } from "./lib/first-visit.ts";
import { daysIn } from "./lib/mapdata.ts";
import {
  dayIn,
  hashWithSelection,
  layerIdsFor,
  lensLayers,
  onlyNewIn,
  readSelection,
  selectionParam,
} from "./lib/selection.ts";
import { setupPanel } from "./panel.ts";
import { setupPlaceSearch } from "./place-search.ts";
import { setupPopups } from "./popup.ts";
import { setupShare } from "./share.ts";
import { setupSurprise } from "./surprise.ts";
import { setupTimeline } from "./timeline.ts";
import { setupTour } from "./tour.ts";
import { ago } from "./util.ts";

const STORAGE_KEY = "githubs-eye:layers:v2";
const BASEMAP = "https://tiles.openfreemap.org/styles/dark";
const mobile = window.matchMedia("(max-width: 700px)");
/** Inside an iframe on another page: the bare map. */
const embed = isEmbed(location.search);
document.body.classList.toggle("embed", embed);
/** Read before the map writes its camera into the address. */
const arrivedWithHash = location.hash !== "";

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
  // Inside another page, plain scrolling must scroll that page.
  cooperativeGestures: embed,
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
  styleBasemap(map);
});

// ---------- slow rotation until the visitor does something ----------
const spinBtn = document.getElementById("spin") as HTMLButtonElement;
// An embedded view stays where its author put it.
let spinning = !embed && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
// Arrow keys and +/- on the focused map move it too: the spin must not take over again afterwards.
for (const ev of ["mousedown", "touchstart", "wheel", "keydown"] as const) {
  map.getCanvasContainer().addEventListener(ev, () => setSpin(false), { passive: true });
}

// ---------- panel visibility ----------
function showPanel(show: boolean) {
  panel.classList.toggle("hidden", !show);
  // A panel slid out of view must not be reachable with Tab or read out by a screen reader.
  panel.inert = !show;
  fitPadding();
}
document.getElementById("collapse")!.addEventListener("click", () => showPanel(false));
document.getElementById("expand")!.addEventListener("click", () => showPanel(true));
if (mobile.matches || embed) {
  panel.classList.add("hidden");
  panel.inert = true;
}
window.addEventListener("resize", fitPadding);
// The page itself never scrolls; this undoes a scroll the browser makes on its own, e.g. to show a focused element.
window.addEventListener("scroll", () => window.scrollTo(0, 0));

// The link out of an embed leads to what is on screen right now.
const openFull = document.getElementById("open-full") as HTMLAnchorElement;
for (const ev of ["pointerdown", "focus", "click"] as const) {
  openFull.addEventListener(ev, () => {
    openFull.href = fullViewUrl(location.href);
  });
}

// ---------- boot ----------
/** The parameters of the hash, or of the query of older links, whichever names a selection. */
function urlParams(layers: LayerEntry[]): URLSearchParams {
  const hash = new URLSearchParams(location.hash.slice(1));
  return readSelection(hash, layers) ? hash : new URLSearchParams(location.search);
}

/** The selection the URL names (hash first, then the query of older links), else the remembered one, else highlights. */
function initialLayers(layers: LayerEntry[]): { ids: string[]; fromUrl: boolean } {
  const fromUrl = readSelection(urlParams(layers), layers);
  if (fromUrl) return { ids: fromUrl, fromUrl: true };
  // An embedded map shows what its address says, not what this visitor chose elsewhere.
  if (embed) return { ids: FEATURED, fromUrl: false };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (Array.isArray(saved)) return { ids: layerIdsFor(saved, layers), fromUrl: false };
  } catch {
    // a broken entry just means: start with the highlights
  }
  return { ids: FEATURED, fromUrl: false };
}

/** Writes the selection into the hash, next to the camera, and drops the query of older links. */
function writeSelection(store: LayerStore, layers: LayerEntry[]) {
  const day = store.day ? `&day=${store.day}` : "";
  const area = store.area ? `&${areaParam(store.area)}` : "";
  const hash = hashWithSelection(location.hash, `${selectionParam(store.enabled, layers, store.onlyNew)}${day}${area}`);
  history.replaceState(history.state, "", `${location.pathname}${embed ? "?embed=1" : ""}${hash}`);
}

/** The past days the site has; none on a site without an archive yet. */
async function pastDays(): Promise<string[]> {
  try {
    const res = await fetch("data/history/index.json", { cache: "no-cache" });
    return res.ok ? daysIn(await res.json()) : [];
  } catch {
    return [];
  }
}

async function boot() {
  const history = pastDays();
  const res = await fetch("data/layers.json", { cache: "no-cache" });
  const catalogue: Catalogue = await res.json();
  const sources = catalogue.layers;
  const store = new LayerStore(map, new Map(sources.map((s) => [s.id, s])), styleReady);
  const withData = sources.filter((s) => s.count > 0);

  const datasets = withData.flatMap((s) => s.sources);
  document.getElementById("repo-count")!.textContent = String(new Set(datasets.map((x) => x.repo)).size);
  document.getElementById("updated")!.textContent =
    `${withData.length} layers · ${datasets.length} datasets · collected ${ago(catalogue.generatedAt)}`;

  let here: Here | undefined;
  setupPanel(sources, store, {
    showEverywhere: () => here?.off(),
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
  const popups = setupPopups(map, store, () => setSpin(false));
  const days = await history;
  const timeline = setupTimeline(document.getElementById("timeline")!, store, days, () => setSpin(false));
  setupPlaceSearch(document.getElementById("place-search") as HTMLFormElement, {
    map,
    onFly() {
      setSpin(false);
      if (mobile.matches) showPanel(false);
    },
  });
  here = setupHere(document.getElementById("here") as HTMLButtonElement, {
    map,
    store,
    layers: sources,
    onStart: () => setSpin(false),
  });
  setupSurprise(document.getElementById("surprise") as HTMLButtonElement, {
    map,
    store,
    popups,
    layers: sources,
    onFly() {
      setSpin(false);
      if (mobile.matches) showPanel(false);
    },
  });

  const tour = setupTour(document.getElementById("tour") as HTMLButtonElement, {
    map,
    store,
    popups,
    layers: sources,
    narrow: () => mobile.matches,
    onStart() {
      timeline.stop();
      setSpin(false);
      if (mobile.matches) showPanel(false);
    },
  });

  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
    b.addEventListener("click", () => {
      const preset = b.dataset.preset;
      const lens = lensLayers(preset ?? "", sources);
      if (lens.length > 0) return store.only(lens);
      store.only(preset === "all" ? withData.map((s) => s.id) : preset === "none" ? [] : FEATURED);
    });
  }
  const whatsNew = document.getElementById("whats-new") as HTMLButtonElement;
  const withNew = withData.filter((s) => s.fresh).map((s) => s.id);
  whatsNew.hidden = withNew.length === 0;
  whatsNew.addEventListener("click", () => {
    if (store.onlyNew) return store.setOnlyNew(false);
    store.only(withNew);
    store.setOnlyNew(true);
  });
  setupShare(() => {
    writeSelection(store, sources);
    return location.href;
  });

  const initial = initialLayers(sources);
  store.setOnlyNew(initial.fromUrl && onlyNewIn(urlParams(sources)));
  // A day that has left the two weeks shows the latest data instead.
  const wanted = initial.fromUrl ? dayIn(urlParams(sources)) : undefined;
  if (wanted && days.includes(wanted)) void store.setDay(wanted);
  const area = initial.fromUrl ? areaIn(urlParams(sources)) : undefined;
  if (area) {
    setSpin(false);
    store.setArea(area, initial.ids);
  } else store.set(initial.ids, true);
  writeSelection(store, sources);
  // From now on the URL follows every change, and so does the remembered selection; a shared link is only
  // remembered once the visitor changes it.
  const stateOf = (ids: string[], onlyNew: boolean, day?: string, area?: Area) =>
    `${ids.sort().join(",")}${onlyNew ? " new" : ""} ${day ?? ""} ${area ? areaParam(area) : ""}`;
  const state = () => stateOf([...store.enabled], store.onlyNew, store.day, store.area);
  let last = state();
  let shownDay = store.day;
  store.onChange(() => {
    // An open popup belongs to the day it was opened on.
    if (store.day !== shownDay) popups.close();
    shownDay = store.day;
    whatsNew.setAttribute("aria-pressed", String(store.onlyNew));
    const now = state();
    if (now === last) return;
    last = now;
    writeSelection(store, sources);
    // The tour's layers are not the visitor's choice, nor are the views of what is new or of one area, nor anything
    // inside an embed.
    if (!tour.active && !embed && !store.onlyNew && !store.area) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify([...store.enabled]));
      } catch {
        // Storage blocked or full: the selection is just not remembered.
      }
    }
  });
  // A hash typed into the address bar, or Back and Forward, switches the layers too.
  window.addEventListener("hashchange", () => {
    const params = new URLSearchParams(location.hash.slice(1));
    const ids = readSelection(params, sources);
    if (!ids) return;
    const onlyNew = onlyNewIn(params);
    const wanted = dayIn(params);
    const day = wanted && days.includes(wanted) ? wanted : undefined;
    const area = areaIn(params);
    if (stateOf([...ids], onlyNew, day, area) === state()) return;
    if (area) store.setArea(area, ids);
    else store.only(ids);
    store.setOnlyNew(onlyNew);
    void store.setDay(day);
  });
  const visit = { link: arrivedWithHash || initial.fromUrl, embed };
  if (greetsWithTour(visit, (key) => localStorage.getItem(key), [STORAGE_KEY, TOUR_SEEN_KEY])) tour.start();
  queueSpin();
}

boot().catch((e) => {
  console.error(e);
  document.getElementById("updated")!.textContent = "The layer catalogue could not be loaded. Please reload.";
});
