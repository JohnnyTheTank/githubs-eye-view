/**
 * The List view: what is in the visible part of the map as a list, for keyboards and screen readers
 * (docs/features/list-view.md, ADR 0051). The dots on the canvas can be neither tabbed to nor read out.
 */
import type { Map as MapLibre } from "maplibre-gl";
import { MIN_ZOOM, visibleArea } from "./here.ts";
import { colorOf, type LayerStore } from "./layers.ts";
import { fmtNumber, layerText, t } from "./lib/i18n.ts";
import { distanceText, inView, type Spot, type View } from "./lib/list-items.ts";
import { details, type Popups } from "./popup.ts";
import { esc } from "./util.ts";

/** Items per layer at first, and how many each "Show more" adds, up to `MOST`. */
const FIRST = 5;
const MORE = 10;
const MOST = 50;
/** Layers listed. More than this and the list is a wall: the visitor is told to zoom in or switch layers off. */
const MOST_LAYERS = 30;
/** Below the zoom of the Area filter the visible part of the globe is no rectangle; this far from the centre counts. */
const FAR_KM = 8000;
/** How long the map must stand still before the list follows it. */
const SETTLE_MS = 250;

interface Group {
  id: string;
  total: number;
  spots: Spot[];
}

export interface ListView {
  readonly isOpen: boolean;
  open(): void;
  /** Closes the list; `refocus` puts the keyboard focus back on the toolbar button. */
  close(refocus?: boolean): void;
  /** Texts again in the language now in force. */
  retranslate(): void;
}

export function setupListView({
  map,
  store,
  popups,
  button,
  narrow,
}: {
  map: MapLibre;
  store: LayerStore;
  popups: Popups;
  button: HTMLButtonElement;
  /** True on a phone, where the list is a sheet over the map. */
  narrow: () => boolean;
}): ListView {
  const view = document.getElementById("list-view")!;
  const summary = document.getElementById("list-summary")!;
  const body = document.getElementById("list-body")!;
  const announce = document.getElementById("announce")!;
  view.tabIndex = -1;
  view.setAttribute("aria-describedby", "list-summary");

  /** How many items of a layer are shown. */
  const shown = new Map<string, number>();
  /** Properties already fetched, so a redrawn list does not flash. */
  const known = new Map<string, Record<string, any>>();
  let open = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let announced = "";
  let lazy: IntersectionObserver | undefined;

  const keyOf = (layer: string, index: number) => `${store.dayOf(layer) ?? ""}/${layer}#${index}`;

  function currentView(): View {
    const centre = map.getCenter().wrap();
    return {
      centre: [centre.lng, centre.lat],
      area: map.getZoom() >= MIN_ZOOM ? visibleArea(map) : undefined,
      radiusKm: FAR_KM,
      within: store.area,
      onlyNew: store.onlyNew,
    };
  }

  function groups(): Group[] {
    const now = currentView();
    return [...store.loaded]
      .map(([id, drawn]) => ({ id, ...inView(drawn.file, now, MOST) }))
      .filter((g) => g.total > 0)
      .sort((a, b) => a.spots[0].km - b.spots[0].km);
  }

  /** What an item shows once its details are in: the title, and the label or the value. */
  function fill(item: HTMLElement, layer: string, props: Record<string, any>) {
    const s = store.byId.get(layer)!;
    const from = s.sources[Number(props._s ?? 0)] ?? s.sources[0];
    const label =
      props.label != null
        ? String(props.label)
        : props.value != null
          ? `${props.value}${from?.unit ? ` ${from.unit}` : ""}`
          : "";
    item.querySelector(".list-title")!.textContent = String(props.title || layerText(s).name);
    item.querySelector(".list-label")!.textContent = label;
  }

  function fetchTitle(item: HTMLElement) {
    const { layer, index } = item.dataset;
    const hit = { layer: layer!, index: Number(index), day: store.dayOf(layer!) };
    const key = keyOf(hit.layer, hit.index);
    details(hit)
      .then((props) => {
        known.set(key, props);
        if (item.isConnected) fill(item, hit.layer, props);
      })
      .catch(() => {
        if (item.isConnected) item.querySelector(".list-title")!.textContent = t("popup.failed");
      });
  }

  function itemHtml(layer: string, spot: Spot, name: string): string {
    const text = distanceText(spot.km, fmtNumber);
    return `<li><button type="button" class="list-item" data-layer="${esc(layer)}" data-index="${spot.index}" data-lon="${spot.lon}" data-lat="${spot.lat}">
      <span class="sr-only">${esc(name)}. </span>
      <span class="list-title">${esc(t("panel.loading"))}</span>
      <span class="list-label"></span>
      <span class="list-km">${esc(text)}</span>
    </button></li>`;
  }

  /** Writes the list. `focus` says which control gets the focus afterwards. */
  function render(focus?: { layer: string; index?: number }) {
    const all = groups();
    const total = all.reduce((n, g) => n + g.total, 0);
    const far = map.getZoom() < MIN_ZOOM;
    const listed = all.slice(0, MOST_LAYERS);
    const stateText =
      store.enabled.size === 0
        ? t("list.noLayers")
        : all.length === 0
          ? store.loading.size > 0
            ? t("panel.loading")
            : t("list.empty")
          : t("list.summary", { count: fmtNumber(total), layers: fmtNumber(all.length) });
    summary.textContent = stateText;

    const html = listed
      .map((g) => {
        const s = store.byId.get(g.id)!;
        const name = layerText(s).name;
        const count = Math.min(shown.get(g.id) ?? FIRST, g.spots.length);
        const items = g.spots
          .slice(0, count)
          .map((spot) => itemHtml(g.id, spot, name))
          .join("");
        const more =
          count < g.spots.length
            ? `<button type="button" class="btn btn-sm list-more" data-more="${esc(g.id)}">${esc(t("list.more"))}<span class="sr-only"> · ${esc(name)}</span></button>`
            : "";
        return `<section class="list-group" aria-labelledby="lg-${esc(g.id)}">
          <h3 id="lg-${esc(g.id)}" class="list-group-head" style="--c:${colorOf(s)}">
            <span class="list-dot" aria-hidden="true"></span>
            <span class="list-group-name">${esc(name)}</span>
            <span class="list-group-count">${esc(t("list.group", { shown: fmtNumber(count), total: fmtNumber(g.total) }))}</span>
          </h3>
          <ul class="list-items">${items}</ul>${more}
        </section>`;
      })
      .join("");
    const hint = all.length > 0 ? `<p class="list-note">${esc(t("list.hint"))}</p>` : "";
    const nearest = far && all.length > 0 ? `<p class="list-note">${esc(t("list.nearest"))}</p>` : "";
    const rest = all.length - listed.length;
    const cut = rest > 0 ? `<p class="list-note">${esc(t("list.hidden", { count: fmtNumber(rest) }))}</p>` : "";
    const scroll = body.scrollTop;
    const had = body.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
    const keep =
      focus ?? (had && { layer: had.dataset.layer ?? had.dataset.more ?? "", index: Number(had.dataset.index) });
    lazy?.disconnect();
    body.innerHTML = `${hint}${nearest}${html}${cut}`;
    body.scrollTop = scroll;

    const items = [...body.querySelectorAll<HTMLElement>(".list-item")];
    for (const item of items) {
      const cached = known.get(keyOf(item.dataset.layer!, Number(item.dataset.index)));
      if (cached) fill(item, item.dataset.layer!, cached);
    }
    const pending = items.filter((i) => !known.has(keyOf(i.dataset.layer!, Number(i.dataset.index))));
    if (typeof IntersectionObserver === "undefined") for (const item of pending) fetchTitle(item);
    else {
      // Details come in chunks of 250 features: only what scrolls into sight is asked for.
      lazy = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            lazy?.unobserve(e.target);
            fetchTitle(e.target as HTMLElement);
          }
        },
        { root: body, rootMargin: "120px" },
      );
      for (const item of pending) lazy.observe(item);
    }
    if (keep && body.isConnected) restoreFocus(keep);
    return { total, layers: all.length, text: stateText };
  }

  function restoreFocus({ layer, index }: { layer: string; index?: number }) {
    const target =
      (index !== undefined && !Number.isNaN(index)
        ? body.querySelector<HTMLElement>(`.list-item[data-layer="${CSS.escape(layer)}"][data-index="${index}"]`)
        : null) ??
      body.querySelector<HTMLElement>(`.list-more[data-more="${CSS.escape(layer)}"]`) ??
      body.querySelector<HTMLElement>(".list-item");
    (target ?? view).focus({ preventScroll: true });
  }

  /** Reads the result out, once per change. */
  function say(text: string) {
    if (text === announced) return;
    announced = text;
    announce.textContent = text;
  }

  function refresh() {
    if (!open) return;
    const { text } = render();
    say(text);
  }

  /** The list follows the map once it has stopped, and the layers when they change. */
  function later() {
    if (!open) return;
    clearTimeout(timer);
    timer = setTimeout(refresh, SETTLE_MS);
  }
  map.on("moveend", later);
  store.onChange(later);

  function show() {
    if (open) return;
    open = true;
    view.hidden = false;
    button.setAttribute("aria-expanded", "true");
    document.body.classList.add("listing");
    announced = "";
    render();
    // The region is named, and described by the summary: a screen reader says both.
    view.focus({ preventScroll: true });
  }

  function hide(refocus = false) {
    if (!open) return;
    open = false;
    clearTimeout(timer);
    lazy?.disconnect();
    view.hidden = true;
    button.setAttribute("aria-expanded", "false");
    document.body.classList.remove("listing");
    if (refocus) button.focus({ preventScroll: true });
  }

  /** Flies to a thing and opens its popup. */
  function go(item: HTMLElement) {
    const { layer, index, lon, lat } = item.dataset;
    const at: [number, number] = [Number(lon), Number(lat)];
    const where = { layer: layer!, index: Number(index) };
    // On a phone the sheet covers the map: close it, and let focus come back to the toolbar button.
    const phone = narrow();
    if (phone) hide();
    // MapLibre jumps instead of flying for visitors who prefer reduced motion.
    map.flyTo({ center: at, zoom: Math.max(map.getZoom(), 6), speed: 1.2 });
    popups.open(at, where.layer, where.index, () => {
      const same = body.querySelector<HTMLElement>(
        `.list-item[data-layer="${CSS.escape(where.layer)}"][data-index="${where.index}"]`,
      );
      return open ? (same ?? view) : button;
    });
  }

  button.addEventListener("click", () => (open ? hide() : show()));
  document.getElementById("list-close")!.addEventListener("click", () => hide(true));
  body.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const item = target.closest<HTMLElement>(".list-item");
    if (item) return go(item);
    const more = target.closest<HTMLElement>("[data-more]");
    if (!more) return;
    const id = more.dataset.more!;
    const before = shown.get(id) ?? FIRST;
    shown.set(id, Math.min(MOST, before + MORE));
    // The first new item is where reading goes on.
    const spot = groups().find((g) => g.id === id)?.spots[before];
    render(spot ? { layer: id, index: spot.index } : { layer: id });
  });
  view.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      // A popup opened from here goes first.
      if (popups.isOpen) popups.close();
      else hide(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const stops = [...view.querySelectorAll<HTMLElement>(".list-item, .list-more, #list-close")];
      const at = stops.indexOf(document.activeElement as HTMLElement);
      if (at < 0 && document.activeElement !== view) return;
      const next = stops[at + (e.key === "ArrowDown" ? 1 : -1)] ?? stops[at];
      next?.focus({ preventScroll: false });
    } else return;
    e.preventDefault();
    // Keeps Escape from also ending the tour or closing a popup.
    e.stopPropagation();
  });

  return {
    get isOpen() {
      return open;
    },
    open: show,
    close: hide,
    retranslate() {
      announced = "";
      refresh();
    },
  };
}
