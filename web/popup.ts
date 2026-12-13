/** Hover label and click popup. Details are downloaded only when someone asks for them. */

import type { LngLatLike, MapGeoJSONFeature, Map as MapLibre, MapMouseEvent } from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import { icon } from "./icons.ts";
import { colorOf, type LayerStore } from "./layers.ts";
import { fmtAgo, fmtDay, fmtNumber, layerText, t } from "./lib/i18n.ts";
import { DETAIL_CHUNK, dataRoot } from "./lib/mapdata.ts";
import { type SeriesChunk, type SeriesIndex, sparkline } from "./lib/series.ts";
import { esc, safeImageUrl, safeUrl } from "./util.ts";

export interface Hit {
  layer: string;
  index: number;
  /** The past day that was on the map when this was picked. */
  day?: string;
}

const chunks = new Map<string, Promise<Record<string, any>[]>>();

/** One feature's properties, from its detail chunk; chunks are fetched once. */
export function details(hit: Hit): Promise<Record<string, any>> {
  const key = `${dataRoot(hit.day)}/details/${hit.layer}/${Math.floor(hit.index / DETAIL_CHUNK)}.json`;
  let chunk = chunks.get(key);
  if (!chunk) {
    chunk = fetch(key, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
    chunk.catch(() => chunks.delete(key));
    chunks.set(key, chunk);
  }
  return chunk.then((c) => c[hit.index % DETAIL_CHUNK] ?? {});
}

let seriesIndex: Promise<SeriesIndex> | undefined;
const seriesChunk = new Map<string, Promise<SeriesChunk>>();

/**
 * The values of one feature over the last days (ADR 0043), or nothing: it has no series, the past days are not
 * on the site yet or the download failed. A past day shows no series: they are made for the latest data.
 */
export async function seriesOf(hit: Hit): Promise<{ days: string[]; values: (number | null)[] } | undefined> {
  if (hit.day) return undefined;
  try {
    seriesIndex ??= fetch("data/series/index.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {}));
    const chunk = Math.floor(hit.index / DETAIL_CHUNK);
    if (!(await seriesIndex)[hit.layer]?.includes(chunk)) return undefined;
    const url = `data/series/${hit.layer}/${chunk}.json`;
    let file = seriesChunk.get(url);
    if (!file) {
      file = fetch(url, { cache: "no-cache" }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      });
      file.catch(() => seriesChunk.delete(url));
      seriesChunk.set(url, file);
    }
    const found = await file;
    const values = found.s[hit.index];
    return values ? { days: found.d, values } : undefined;
  } catch {
    return undefined;
  }
}

const TREND = { width: 220, height: 44 };

/** The line of a feature's values over the last days with its lowest and highest value, as a figure. */
export function trendHtml(days: string[], values: (number | null)[]): string {
  const line = sparkline(days, values, TREND.width, TREND.height);
  if (!line) return "";
  // No unit: the value above has it.
  const num = (v: number) => fmtNumber(v, { maximumSignificantDigits: 4 });
  const caption = `${t("popup.trend", { days: line.span })} · ${t("popup.trendRange", { min: num(line.min), max: num(line.max) })}`;
  const last = line.dots[line.dots.length - 1];
  return `<figure class="pop-trend">
    <svg viewBox="0 0 ${TREND.width} ${TREND.height}" role="img" aria-label="${esc(caption)}">
      <path d="${line.path}" /><circle cx="${last.x}" cy="${last.y}" r="2.5" />
    </svg>
    <figcaption>${esc(caption)}</figcaption>
  </figure>`;
}

/** The button for a camera's live picture. It names the operator's host: that is who gets the request (ADR 0055). */
function liveHtml(image: string): string {
  return `<div class="pop-live"><button type="button" class="btn btn-sm" data-live>${esc(t("popup.live"))}</button>
    <span>${esc(t("popup.liveFrom", { host: new URL(image).host }))}</span></div>`;
}

/** Puts the picture in place of its button. Nothing is asked of the operator before this. */
function loadLive(slot: HTMLElement, image: string, alt: string) {
  const { host } = new URL(image);
  const note = document.createElement("p");
  note.setAttribute("role", "status");
  const img = document.createElement("img");
  img.alt = alt;
  img.referrerPolicy = "no-referrer";
  img.addEventListener("load", () => {
    note.textContent = host;
  });
  img.addEventListener("error", () => {
    img.remove();
    note.textContent = t("popup.liveFailed", { host });
  });
  slot.classList.add("is-open");
  slot.replaceChildren(img, note);
  note.textContent = t("popup.liveLoading", { host });
  img.src = image;
}

function hitsAt(map: MapLibre, store: LayerStore, e: MapMouseEvent, pad: number): Hit[] {
  const layers = store.interactive();
  if (layers.length === 0) return [];
  const found: MapGeoJSONFeature[] = map.queryRenderedFeatures(
    [
      [e.point.x - pad, e.point.y - pad],
      [e.point.x + pad, e.point.y + pad],
    ],
    { layers },
  );
  const seen = new Set<string>();
  const hits: Hit[] = [];
  for (const f of found) {
    const layer = String(f.source);
    const hit = { layer, index: Number(f.properties.i), day: store.dayOf(layer) };
    const key = `${hit.layer}#${hit.index}`;
    if (!seen.has(key)) hits.push(hit);
    seen.add(key);
  }
  return hits.slice(0, 30);
}

/** Where the keyboard focus goes back to when the popup closes; whatever had it before, unless this says otherwise. */
export type FocusTarget = () => HTMLElement | null | undefined;

export interface Popups {
  /** Shows one feature's details, as if it had been clicked. `returnFocus` names where focus goes on closing. */
  open(at: LngLatLike, layer: string, index: number, returnFocus?: FocusTarget): void;
  close(): void;
  /** Whether a popup is on the map. */
  readonly isOpen: boolean;
}

export function setupPopups(map: MapLibre, store: LayerStore): Popups {
  // Focus is moved by hand: the first control MapLibre would pick is replaced when the details arrive.
  const popup = new maplibregl.Popup({
    closeButton: true,
    maxWidth: "340px",
    className: "eye-popup",
    focusAfterOpen: false,
  });
  /** Where focus goes back to on closing, and whether the popup is being replaced by the next one. */
  let returnTo: FocusTarget | undefined;
  let replacing = false;

  /** `step` is the pager button to keep focus on: paging must not drop a keyboard user back onto the page. */
  function render(hits: Hit[], at: number, step?: string) {
    const hit = hits[at];
    const s = store.byId.get(hit.layer)!;
    const node = document.createElement("div");
    // A dialog that is not modal: it is named by the layer, takes focus on opening and gives it back on closing.
    node.setAttribute("role", "dialog");
    node.setAttribute("aria-label", layerText(s).name);
    node.tabIndex = -1;
    node.className = "pop";
    const head = `<div class="pop-src" style="--c:${colorOf(s)}">${esc(layerText(s).name)}</div>`;
    const merged = s.sources.length > 1;
    const pager =
      hits.length > 1
        ? `<div class="pop-pager"><button type="button" class="btn btn-ghost btn-icon btn-sm" data-step="-1" aria-label="${esc(t("popup.previous"))}">${icon("chevron-left")}</button>
           <span>${esc(t("popup.pager", { at: at + 1, count: hits.length }))}</span>
           <button type="button" class="btn btn-ghost btn-icon btn-sm" data-step="1" aria-label="${esc(t("popup.next"))}">${icon("chevron-right")}</button></div>`
        : "";
    node.innerHTML = `${head}<p class="pop-time">${esc(t("popup.loading"))}</p>${pager}`;
    node.addEventListener("click", (e) => {
      const step = (e.target as HTMLElement).closest<HTMLElement>("[data-step]")?.dataset.step;
      if (step) render(hits, (at + Number(step) + hits.length) % hits.length, step);
    });
    popup.setDOMContent(node);
    closeLabel();
    if (step) node.querySelector<HTMLElement>(`[data-step="${step}"]`)?.focus({ preventScroll: true });
    else node.focus({ preventScroll: true });
    details(hit)
      .then((p) => {
        // A merged layer: each feature remembers which of the layer's sources it came from.
        const from = s.sources[Number(p._s ?? 0)];
        const rows = Object.entries((p.extra ?? {}) as Record<string, unknown>)
          .filter(([, v]) => v != null && v !== "")
          .slice(0, 10)
          .map(([k, v]) => `<tr><th>${esc(k.replace(/_/g, " "))}</th><td>${esc(v)}</td></tr>`)
          .join("");
        const value =
          p.label != null
            ? esc(p.label)
            : p.value != null
              ? `${esc(p.value)}${from.unit ? ` <small>${esc(from.unit)}</small>` : ""}`
              : "";
        const link = safeUrl(p.url);
        // A past day has no live picture: what the camera shows now is not what it showed then.
        const image = hit.day ? undefined : safeImageUrl(p.image);
        node.innerHTML = `${head}
          <h3>${esc(p.title ?? "")}</h3>
          ${value ? `<div class="pop-val">${value}</div>` : ""}
          <div class="pop-trend-slot" style="--c:${colorOf(s)}"></div>
          ${merged ? `<div class="pop-time">${esc(from.name)}</div>` : ""}
          ${p.time ? `<div class="pop-time">${esc(fmtAgo(String(p.time)))}</div>` : ""}
          ${hit.day ? `<div class="pop-time">${esc(t("popup.asOf", { day: fmtDay(hit.day) }))}</div>` : ""}
          ${image ? liveHtml(image) : ""}
          ${rows ? `<table>${rows}</table>` : ""}
          <div class="pop-links">
            ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(t("popup.details"))} ↗</a>` : ""}
            <a href="https://github.com/${esc(from.repo)}" target="_blank" rel="noopener">${esc(from.repo)} ↗</a>
          </div>${pager}`;
        // The pager that had focus was replaced with the details.
        if (step && document.activeElement === document.body) {
          node.querySelector<HTMLElement>(`[data-step="${step}"]`)?.focus({ preventScroll: true });
        }
        node.querySelector("[data-live]")?.addEventListener("click", () => {
          loadLive(node.querySelector<HTMLElement>(".pop-live")!, image!, String(p.title ?? ""));
          // The button that had focus is gone, and the popup has grown: keep both on the map and in the popup.
          node.focus({ preventScroll: true });
          popup.setLngLat(popup.getLngLat());
          const below =
            popup.getElement().getBoundingClientRect().bottom - map.getContainer().getBoundingClientRect().bottom;
          // 40 px: the attribution line at the bottom edge.
          if (below > -40) map.panBy([0, below + 40]);
        });
        // The line follows when it arrives: the popup does not wait for it.
        void seriesOf(hit).then((found) => {
          const slot = node.querySelector(".pop-trend-slot");
          if (found && slot) slot.innerHTML = trendHtml(found.days, found.values);
        });
      })
      .catch(() => {
        node.innerHTML = `${head}<p class="pop-time">${esc(t("popup.failed"))}</p>${pager}`;
      });
  }

  /** MapLibre's close button is named in English. */
  function closeLabel() {
    const button = document.querySelector<HTMLElement>(".eye-popup .maplibregl-popup-close-button");
    button?.setAttribute("aria-label", t("popup.close"));
  }

  const open = (at: LngLatLike, hits: Hit[], returnFocus?: FocusTarget) => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    replacing = true;
    popup.setLngLat(at).addTo(map);
    replacing = false;
    returnTo = returnFocus ?? (() => before);
    render(hits, 0);
  };
  popup.on("close", () => {
    if (replacing) return;
    const back = returnTo?.();
    returnTo = undefined;
    // Focus went with the popup, onto the page: take it back to where it was. A click elsewhere keeps its own focus.
    const active = document.activeElement;
    if ((!active || active === document.body) && back?.isConnected) back.focus({ preventScroll: true });
  });
  // Escape closes the popup, wherever the focus is on the page. Fields and lists that use Escape keep it for themselves.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.defaultPrevented || !popup.isOpen()) return;
    popup.remove();
  });
  const controls: Popups = {
    open: (at, layer, index, returnFocus) => open(at, [{ layer, index, day: store.dayOf(layer) }], returnFocus),
    close: () => void popup.remove(),
    get isOpen() {
      return popup.isOpen();
    },
  };

  map.on("click", (e) => {
    const hits = hitsAt(map, store, e, 5);
    if (hits.length > 0) open(e.lngLat, hits);
  });

  // Hover label: layer name only, so nothing has to be downloaded. Touch devices have no hover.
  if (!window.matchMedia("(hover: hover)").matches) return controls;
  const tip = document.getElementById("tip")!;
  let last: MapMouseEvent | undefined;
  let queued = false;
  map.on("mousemove", (e) => {
    last = e;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!last || map.isMoving()) {
        tip.hidden = true;
        return;
      }
      const hits = hitsAt(map, store, last, 2);
      map.getCanvas().style.cursor = hits.length > 0 ? "pointer" : "";
      tip.hidden = hits.length === 0;
      if (hits.length === 0) return;
      const s = store.byId.get(hits[0].layer)!;
      const name = layerText(s).name;
      tip.textContent = hits.length > 1 ? `${name} +${hits.length - 1}` : name;
      tip.style.setProperty("--c", colorOf(s));
      tip.style.transform = `translate(${last.originalEvent.clientX + 14}px, ${last.originalEvent.clientY + 12}px)`;
    });
  });
  map.on("mouseout", () => {
    tip.hidden = true;
  });
  return controls;
}
