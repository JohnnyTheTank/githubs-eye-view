/** The place search under the star button (docs/features/place-search.md, ADR 0034). */
import type { Map as MapLibre } from "maplibre-gl";
import { t } from "./lib/i18n.ts";
import { type Place, parsePhoton, photonUrl } from "./lib/places.ts";
import { esc, isTypingTarget } from "./util.ts";

const MIN_CHARS = 3;
const WAIT_MS = 350;

export function setupPlaceSearch(form: HTMLFormElement, { map, onFly }: { map: MapLibre; onFly: () => void }) {
  const input = form.querySelector("input")!;
  const list = form.querySelector<HTMLElement>("[role=listbox]")!;
  const status = form.querySelector<HTMLElement>(".place-status")!;
  let places: Place[] = [];
  let active = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: AbortController | undefined;
  /** Text of the last request, so the same words are not asked twice. */
  let asked = "";

  function show(text: string) {
    status.textContent = text;
    status.hidden = text === "";
    form.classList.toggle("open", text !== "" || places.length > 0);
    input.setAttribute("aria-expanded", String(places.length > 0));
  }

  function render() {
    list.innerHTML = places
      .map(
        (p, i) =>
          `<div id="place-${i}" role="option" aria-selected="${i === active}"${i === active ? ' class="active"' : ""}>
            <span class="place-name">${esc(p.label)}</span><span class="place-detail">${esc(p.detail)}</span>
          </div>`,
      )
      .join("");
    if (active >= 0) input.setAttribute("aria-activedescendant", `place-${active}`);
    else input.removeAttribute("aria-activedescendant");
  }

  function close() {
    places = [];
    active = -1;
    render();
    show("");
  }

  async function search(q: string) {
    running?.abort();
    running = new AbortController();
    asked = q;
    show(t("place.searching"));
    try {
      const res = await fetch(photonUrl(q), { signal: running.signal });
      if (!res.ok) throw new Error(String(res.status));
      places = parsePhoton(await res.json());
      active = -1;
      render();
      show(places.length ? "" : t("place.none"));
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      asked = "";
      places = [];
      render();
      show(t("place.unavailable"));
    }
  }

  function go(p: Place) {
    input.value = p.label;
    close();
    input.blur();
    onFly();
    if (p.bbox) map.fitBounds(p.bbox, { padding: 60, maxZoom: Math.max(p.zoom, 12), duration: 2000 });
    else map.flyTo({ center: p.center, zoom: p.zoom, speed: 1.2 });
  }

  function move(by: number) {
    if (places.length === 0) return;
    active = (active + by + places.length) % places.length;
    render();
  }

  input.addEventListener("input", () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < MIN_CHARS) {
      running?.abort();
      asked = "";
      close();
      return;
    }
    if (q === asked) return;
    timer = setTimeout(() => search(q), WAIT_MS);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Escape") {
      if (places.length === 0 && status.hidden) input.blur();
      close();
    } else return;
    e.preventDefault();
    // Keeps Escape from also ending the tour or closing a popup.
    e.stopPropagation();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    // A search still waiting for the typing pause is for newer text than the list shows.
    clearTimeout(timer);
    if (places.length > 0 && q === asked) go(places[Math.max(active, 0)]);
    else if (q.length >= MIN_CHARS && q !== asked) void search(q);
  });
  // Pressing on the list keeps the focus in the field, so the list stays open until the click picks a place.
  list.addEventListener("mousedown", (e) => e.preventDefault());
  // click, not mousedown: picking closes the list, and on a touch screen the rest of the tap would land on the map
  // underneath and open a popup there.
  list.addEventListener("click", (e) => {
    const option = (e.target as HTMLElement).closest("[role=option]");
    if (!option) return;
    go(places[Number(option.id.slice("place-".length))]);
  });
  input.addEventListener("blur", () => setTimeout(() => form.classList.remove("open"), 150));
  input.addEventListener("focus", () => {
    if (places.length > 0 || !status.hidden) form.classList.add("open");
  });
  // "/" jumps into the field. Shift is allowed: many keyboards need it for the slash.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
    // Hidden in embed mode.
    if (input.getClientRects().length === 0) return;
    e.preventDefault();
    input.focus();
  });
}
