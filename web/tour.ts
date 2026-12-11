/** A short guided tour over the globe, started by its button and on the first visit (docs/features/tour.md). */
import type { Map as MapLibre } from "maplibre-gl";
import { FEATURED } from "./config.ts";
import type { LayerStore } from "./layers.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { TOUR_SEEN_KEY } from "./lib/first-visit.ts";
import { fmtNumber, t } from "./lib/i18n.ts";
import { readSelection } from "./lib/selection.ts";
import { STEPS } from "./lib/tour-steps.ts";
import type { Popups } from "./popup.ts";

export function setupTour(
  button: HTMLButtonElement,
  {
    map,
    store,
    popups,
    layers,
    narrow,
    onStart,
  }: {
    map: MapLibre;
    store: LayerStore;
    popups: Popups;
    layers: LayerEntry[];
    /** True on a phone: the camera then stays further out. */
    narrow: () => boolean;
    onStart: () => void;
  },
) {
  const card = document.getElementById("tour-card")!;
  const find = <T extends HTMLElement>(selector: string) => card.querySelector<T>(selector)!;
  const back = find<HTMLButtonElement>("[data-tour=back]");
  const next = find<HTMLButtonElement>("[data-tour=next]");
  /** The visitor's own layers, to be put back at the end; undefined while no tour runs. */
  let before: { layers: string[]; onlyNew: boolean; day?: string } | undefined;
  /** Where the keyboard focus was before the tour, to go back there. */
  let focusBefore: HTMLElement | undefined;
  let at = 0;

  /** The card's texts for the current stop. */
  function label() {
    const s = STEPS[at];
    find(".tour-count").textContent = `${fmtNumber(at + 1)} / ${fmtNumber(STEPS.length)}`;
    find("h2").textContent = t(s.title);
    find(".tour-text").textContent = t(s.text);
    next.textContent = t(at === STEPS.length - 1 ? "tour.done" : "tour.next");
  }

  function go(step: number) {
    at = step;
    const s = STEPS[at];
    label();
    back.disabled = at === 0;
    popups.close();
    store.only(s.show === "featured" ? FEATURED : (readSelection(new URLSearchParams(s.show), layers) ?? []));
    map.flyTo({ center: s.center, zoom: s.zoom - (narrow() ? 0.9 : 0), pitch: 0, bearing: 0, speed: 0.8 });
  }

  function end() {
    if (!before) return;
    const own = before;
    before = undefined;
    card.hidden = true;
    document.body.classList.remove("touring");
    popups.close();
    store.only(own.layers);
    void store.setDay(own.day);
    store.setOnlyNew(own.onlyNew);
    // The card's buttons are gone: without this, focus would fall back to the start of the page.
    (focusBefore?.isConnected ? focusBefore : button).focus({ preventScroll: true });
    focusBefore = undefined;
  }

  function start() {
    if (!before && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      focusBefore = document.activeElement;
    }
    before ??= { layers: [...store.enabled], onlyNew: store.onlyNew, day: store.day };
    void store.setDay(undefined);
    card.hidden = false;
    document.body.classList.add("touring");
    onStart();
    go(0);
    // Keyboard and screen reader users land in the card, also when the tour starts by itself.
    next.focus({ preventScroll: true });
    try {
      localStorage.setItem(TOUR_SEEN_KEY, "1");
    } catch {
      // blocked storage: the tour then never starts by itself anyway
    }
  }

  button.addEventListener("click", start);
  back.addEventListener("click", () => go(at - 1));
  next.addEventListener("click", () => (at === STEPS.length - 1 ? end() : go(at + 1)));
  find("[data-tour=close]").addEventListener("click", end);
  document.addEventListener("keydown", (e) => {
    // Escape in a text field clears that field; it does not end the tour.
    if (e.key === "Escape" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) end();
  });

  return {
    start,
    retranslate: () => before && label(),
    get active() {
      return before !== undefined;
    },
  };
}
