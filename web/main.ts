import * as maplibregl from "maplibre-gl";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "./style.css";
import { paintBasemap, styleBasemap } from "./basemap.ts";
import { FEATURED } from "./config.ts";
import { setupFindThing } from "./find-thing.ts";
import { type Here, setupHere } from "./here.ts";
import { setupHotspots } from "./hotspots.ts";
import { fillIcons } from "./icons.ts";
import { chosenLang, onLang, setupLanguage, startLanguage } from "./language.ts";
import { LayerStore } from "./layers.ts";
import { type Area, areaIn, areaParam } from "./lib/area.ts";
import type { Catalogue, LayerEntry } from "./lib/catalogue.ts";
import { fullViewUrl, isEmbed } from "./lib/embed.ts";
import { greetsWithTour, TOUR_SEEN_KEY } from "./lib/first-visit.ts";
import { fmtAgo, fmtNumber, t } from "./lib/i18n.ts";
import { daysIn } from "./lib/mapdata.ts";
import {
  dayIn,
  hashWithSelection,
  layerIdsFor,
  lensLayers,
  onlyNewIn,
  readSelection,
  sameIds,
  selectionParam,
} from "./lib/selection.ts";
import { setupListView } from "./list-view.ts";
import { setupMapLabels } from "./map-labels.ts";
import { setupPanel } from "./panel.ts";
import { setupPanelResize } from "./panel-resize.ts";
import { setupPlaceSearch } from "./place-search.ts";
import { setupPopups } from "./popup.ts";
import { chosenScheme, currentScheme, onScheme, setupScheme } from "./scheme.ts";
import { setupShare } from "./share.ts";
import { setupSurprise } from "./surprise.ts";
import { setupTimeline } from "./timeline.ts";
import { setupTour } from "./tour.ts";
import { setupUnusual } from "./unusual.ts";

const STORAGE_KEY = "githubs-eye:layers:v2";
const BASEMAP = "https://tiles.openfreemap.org/styles/dark";
const mobile = window.matchMedia("(max-width: 700px)");
/** Inside an iframe on another page: the bare map. */
const embed = isEmbed(location.search);
document.body.classList.toggle("embed", embed);
/** Read before the map writes its camera into the address. */
const arrivedWithHash = location.hash !== "";
fillIcons();
const scheme = setupScheme(document.getElementById("scheme") as HTMLButtonElement);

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
// The end-to-end tests read the map's state; their build sets VITE_E2E, the site's build does not.
if (import.meta.env.DEV || import.meta.env.VITE_E2E) (window as unknown as { map: maplibregl.Map }).map = map;
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.GlobeControl(), "bottom-right");
const mapLabels = setupMapLabels(map);

const panel = document.getElementById("panel")!;

/** Keeps the globe centred in the part of the screen the panel leaves free. */
function fitPadding() {
  const open = !panel.classList.contains("hidden");
  const next = {
    top: 0,
    right: 0,
    left: open && !mobile.matches ? panel.offsetWidth + 20 : 0,
    bottom: open && mobile.matches ? panel.offsetHeight : 0,
  };
  // setPadding is a jump and stops any flight. A phone's keyboard closing after a place search fires resize, which
  // must not cut that flight short: only a real change of the padding is applied.
  const now = map.getPadding();
  if (next.top === now.top && next.right === now.right && next.bottom === now.bottom && next.left === now.left) return;
  map.setPadding(next);
}

map.on("style.load", () => {
  fitPadding();
  map.setProjection({ type: "globe" });
  styleBasemap(map);
  paintBasemap(map, currentScheme());
});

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
setupPanelResize(document.getElementById("panel-resize")!, fitPadding);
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

/** The part of the query that outlives older links' selection: embed mode, colour scheme and language. */
function keptQuery(): string {
  const now = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  if (embed) kept.set("embed", "1");
  for (const key of ["scheme", "lang"]) {
    const value = now.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  return query ? `?${query}` : "";
}

/** Writes the selection into the hash, next to the camera, and drops the query of older links. */
function writeSelection(store: LayerStore, layers: LayerEntry[]) {
  const day = store.day ? `&day=${store.day}` : "";
  const area = store.area ? `&${areaParam(store.area)}` : "";
  const hash = hashWithSelection(location.hash, `${selectionParam(store.enabled, layers, store.onlyNew)}${day}${area}`);
  history.replaceState(history.state, "", `${location.pathname}${keptQuery()}${hash}`);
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
  const repos = new Set(datasets.map((x) => x.repo)).size;
  const updated = document.getElementById("updated")!;
  const header = () => {
    document.getElementById("repo-count")!.textContent = fmtNumber(repos);
    updated.removeAttribute("data-i18n");
    updated.textContent = t("panel.updated", {
      layers: fmtNumber(withData.length),
      datasets: fmtNumber(datasets.length),
      ago: fmtAgo(catalogue.generatedAt),
    });
  };
  header();

  /** Switches a layer on and frames it once drawn; false when it has nothing to frame. */
  const zoomTo = async (id: string) => {
    if (mobile.matches) showPanel(false);
    await store.show(id);
    const b = store.loaded.get(id)?.bounds;
    if (!b) return false;
    // Layers spread over most of the world cannot be framed: show the whole globe instead.
    if (b[1][0] - b[0][0] > 150) map.easeTo({ zoom: 1.6, duration: 1200 });
    else map.fitBounds(b, { padding: 60, maxZoom: 8, duration: 1500 });
    return true;
  };
  let here: Here | undefined;
  const panelView = setupPanel(sources, store, {
    showEverywhere: () => here?.off(),
    zoomTo: (id) => void zoomTo(id),
  });
  const popups = setupPopups(map, store);
  const findThing = setupFindThing({
    panel: document.getElementById("panel")!,
    store,
    map,
    popups,
    onFly() {
      if (mobile.matches) showPanel(false);
    },
  });
  const days = await history;
  // Only a site with past days has anything unusual to show; the section stays hidden until the file has arrived.
  const unusual = setupUnusual(document.getElementById("unusual")!, store, sources, {
    zoomTo: (id) => void zoomTo(id),
  });
  const timeline = setupTimeline(document.getElementById("timeline")!, store, days);
  setupPlaceSearch(document.getElementById("place-search") as HTMLFormElement, {
    map,
    onFly() {
      if (mobile.matches) showPanel(false);
    },
  });
  here = setupHere(document.getElementById("here") as HTMLButtonElement, { map, store, layers: sources });
  const hotspots = setupHotspots(
    document.getElementById("hotspots-toggle") as HTMLButtonElement,
    document.getElementById("hotspots")!,
    {
      map,
      store,
      onFly() {
        if (mobile.matches) showPanel(false);
      },
    },
  );
  setupSurprise(document.getElementById("surprise") as HTMLButtonElement, {
    map,
    store,
    popups,
    layers: sources,
    onFly() {
      if (mobile.matches) showPanel(false);
    },
  });

  const list = setupListView({
    map,
    store,
    popups,
    button: document.getElementById("list") as HTMLButtonElement,
    narrow: () => mobile.matches,
  });
  // On a phone the list and the panel are sheets over the same part of the screen: one at a time.
  document.getElementById("list")!.addEventListener("click", () => {
    if (mobile.matches && list.isOpen) showPanel(false);
  });
  document.getElementById("expand")!.addEventListener("click", () => {
    if (mobile.matches) list.close();
  });

  const tour = setupTour(document.getElementById("tour") as HTMLButtonElement, {
    map,
    store,
    popups,
    layers: sources,
    narrow: () => mobile.matches,
    onStart() {
      list.close();
      timeline.stop();
      if (mobile.matches) showPanel(false);
    },
  });

  /** The layers a preset button switches on: a lens, everything with data, or the highlights. */
  const presetLayers = (preset: string) => {
    const lens = lensLayers(preset, sources);
    if (lens.length > 0) return lens;
    return preset === "all" ? withData.map((s) => s.id) : FEATURED;
  };
  const presets = [...document.querySelectorAll<HTMLButtonElement>("[data-preset]")];
  for (const b of presets) b.addEventListener("click", () => store.only(presetLayers(b.dataset.preset ?? "")));
  /** A preset is pressed while the map shows exactly its layers, unfiltered. */
  const markPresets = () => {
    for (const b of presets) {
      const ids = presetLayers(b.dataset.preset ?? "");
      const exact = ids.length > 0 && !store.onlyNew && !store.area && sameIds(store.enabled, ids);
      b.setAttribute("aria-pressed", String(exact));
    }
  };
  const whatsNew = document.getElementById("whats-new") as HTMLButtonElement;
  const withNew = withData.filter((s) => s.fresh).map((s) => s.id);
  whatsNew.hidden = withNew.length === 0;
  whatsNew.addEventListener("click", () => {
    if (store.onlyNew) return store.setOnlyNew(false);
    store.only(withNew);
    store.setOnlyNew(true);
  });
  setupShare(
    () => {
      writeSelection(store, sources);
      return location.href;
    },
    () => ({ scheme: chosenScheme(), lang: chosenLang() }),
  );

  // A new colour scheme repaints the globe and the layers; a new language every text drawn by code.
  onScheme((next) => {
    // isStyleLoaded() is false while tiles load; the style itself is there once it has loaded once.
    void styleReady.then(() => paintBasemap(map, next));
    store.recolour();
    void unusual.then((u) => u.retranslate());
  });
  onLang(() => {
    header();
    panelView.retranslate();
    findThing.retranslate();
    void unusual.then((u) => u.retranslate());
    timeline.retranslate();
    here?.render();
    list.retranslate();
    mapLabels.render();
    hotspots.render();
    tour.retranslate();
    scheme.render();
    // An open popup was written in the language before.
    popups.close();
  });

  const initial = initialLayers(sources);
  store.setOnlyNew(initial.fromUrl && onlyNewIn(urlParams(sources)));
  // A day that has left the two weeks shows the latest data instead.
  const wanted = initial.fromUrl ? dayIn(urlParams(sources)) : undefined;
  if (wanted && days.includes(wanted)) void store.setDay(wanted);
  const area = initial.fromUrl ? areaIn(urlParams(sources)) : undefined;
  if (area) store.setArea(area, initial.ids);
  else store.set(initial.ids, true);
  writeSelection(store, sources);
  // From now on the URL follows every change, and so does the remembered selection; a shared link is only
  // remembered once the visitor changes it.
  const stateOf = (ids: string[], onlyNew: boolean, day?: string, area?: Area) =>
    `${ids.sort().join(",")}${onlyNew ? " new" : ""} ${day ?? ""} ${area ? areaParam(area) : ""}`;
  const state = () => stateOf([...store.enabled], store.onlyNew, store.day, store.area);
  let last = state();
  let shownDay = store.day;
  markPresets();
  store.onChange(() => {
    // An open popup belongs to the day it was opened on.
    if (store.day !== shownDay) popups.close();
    shownDay = store.day;
    whatsNew.setAttribute("aria-pressed", String(store.onlyNew));
    markPresets();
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

  // Agent tools (ADR 0039): only browsers with WebMCP download them, and an embed offers none.
  if (!embed && ("modelContext" in document || "modelContext" in navigator)) {
    const { setupAgentTools } = await import("./agent.ts");
    setupAgentTools({
      map,
      store,
      popups,
      here,
      tour,
      layers: sources,
      days,
      zoomTo,
      shareLink() {
        writeSelection(store, sources);
        return location.href;
      },
      onFly() {
        if (mobile.matches) showPanel(false);
      },
    });
  }
}

// The language comes first: everything after it writes text.
startLanguage()
  .then(() => {
    scheme.render();
    mapLabels.render();
    setupLanguage(document.getElementById("lang") as HTMLButtonElement, document.getElementById("lang-list")!);
    return boot();
  })
  .catch((e) => {
    console.error(e);
    const updated = document.getElementById("updated")!;
    updated.removeAttribute("data-i18n");
    updated.textContent = t("panel.loadFailed");
  });
