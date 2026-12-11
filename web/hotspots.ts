/**
 * Hotspots: the panel's list of places where several themes light up today, and the flight to one of them
 * (docs/features/hotspots.md, ADR 0045). The list is built by the build into data/hotspots.json and fetched on the
 * first look at it.
 */
import type { Map as MapLibre } from "maplibre-gl";
import { THEMES } from "../collector/lib/themes.ts";
import { colorOf, type LayerStore } from "./layers.ts";
import type { Hotspot, HotspotFile } from "./lib/hotspots.ts";
import { fmtNumber, layerText, t, themeName } from "./lib/i18n.ts";
import { dataRoot } from "./lib/mapdata.ts";
import { esc } from "./util.ts";

/** How many layers a row names before it says "+n more". */
const NAMED = 4;

export interface Hotspots {
  /** Writes every text drawn by code again in the language now in force. */
  render(): void;
}

/** "46.5° N, 30.5° E" for a hotspot no city is near. */
function coordinates(h: Hotspot): string {
  const dir = (x: number, plus: string, minus: string) => `${Math.abs(x).toFixed(1)}° ${x >= 0 ? plus : minus}`;
  return `${dir(h.lat, "N", "S")}, ${dir(h.lon, "E", "W")}`;
}

export function setupHotspots(
  button: HTMLButtonElement,
  section: HTMLElement,
  { map, store, onFly }: { map: MapLibre; store: LayerStore; onFly: () => void },
): Hotspots {
  const list = section.querySelector<HTMLElement>("[data-hotspot-list]")!;
  const status = section.querySelector<HTMLElement>("[data-hotspot-status]")!;
  let loaded: Promise<Hotspot[]> | undefined;
  let hotspots: Hotspot[] = [];
  let failed = false;
  /** The newest click: a flight that is cut short by another one must not filter by its area. */
  let latest = 0;

  /** The layers of a hotspot that this site has data for. */
  const idsOf = (h: Hotspot) => h.layers.map(([id]) => id).filter((id) => store.byId.get(id)?.count);

  function row(h: Hotspot, i: number): string {
    const ids = idsOf(h);
    const themes = h.themes.filter((theme) => theme in THEMES);
    const place = h.place ?? coordinates(h);
    const named = ids.slice(0, NAMED).map((id) => {
      const layer = store.byId.get(id)!;
      return `<span class="hotspot-layer" style="--c:${colorOf(layer)}"><i></i>${esc(layerText(layer).name)}</span>`;
    });
    const more =
      ids.length > NAMED
        ? `<span class="hotspot-more">${esc(t("hotspots.more", { count: ids.length - NAMED }))}</span>`
        : "";
    const summary = t("hotspots.summary", { themes: fmtNumber(themes.length), layers: fmtNumber(ids.length) });
    const icons = themes
      .map(
        (theme) =>
          `<span title="${esc(themeName(theme, THEMES[theme].label))}" aria-hidden="true">${THEMES[theme].icon}</span>`,
      )
      .join("");
    return `<li>
      <button type="button" class="hotspot" data-hotspot="${i}" aria-label="${esc(t("hotspots.open", { place, summary }))}">
        <span class="hotspot-rank" aria-hidden="true">${i + 1}</span>
        <span class="hotspot-body">
          <strong class="hotspot-place">${esc(place)}</strong>
          <span class="hotspot-meta"><span class="hotspot-icons">${icons}</span>${esc(summary)}</span>
          <span class="hotspot-layers">${named.join("")}${more}</span>
        </span>
      </button>
    </li>`;
  }

  /** Marks the hotspot whose area the map is filtered by. */
  function mark() {
    const a = store.area;
    list.querySelectorAll<HTMLElement>("[data-hotspot]").forEach((el) => {
      const h = hotspots[Number(el.dataset.hotspot)];
      const same = !!a && !!h && a.w === h.area.w && a.s === h.area.s && a.e === h.area.e && a.n === h.area.n;
      if (same) el.setAttribute("aria-current", "true");
      else el.removeAttribute("aria-current");
    });
  }

  function render() {
    if (section.hidden) return;
    const usable = hotspots.filter((h) => idsOf(h).length > 0);
    hotspots = usable;
    status.textContent = failed
      ? t("hotspots.failed")
      : !loaded
        ? t("hotspots.loading")
        : usable.length === 0
          ? t("hotspots.none")
          : "";
    status.hidden = status.textContent === "";
    list.innerHTML = usable.map(row).join("");
    mark();
  }

  async function load() {
    loaded ??= fetch(`${dataRoot(undefined)}/hotspots.json`, { cache: "no-cache" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<HotspotFile>;
      })
      .then((file) => (Array.isArray(file.hotspots) ? file.hotspots : []));
    try {
      hotspots = await loaded;
      failed = false;
    } catch (e) {
      console.warn("could not load the hotspots", e);
      // A later press tries again.
      loaded = undefined;
      failed = true;
      hotspots = [];
    }
    render();
  }

  function setOpen(open: boolean) {
    section.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (!open) return;
    render();
    void load();
    section.scrollIntoView({ block: "nearest" });
  }

  button.addEventListener("click", () => setOpen(section.hidden !== false));
  section.querySelector("[data-hotspot-close]")!.addEventListener("click", () => {
    setOpen(false);
    button.focus();
  });

  list.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-hotspot]");
    const h = target && hotspots[Number(target.dataset.hotspot)];
    if (!h) return;
    const turn = ++latest;
    const ids = idsOf(h);
    onFly();
    // The layers come in while the camera flies; once it is there, they are cut down to what lies around.
    store.only(ids);
    map.fitBounds(
      [
        [h.area.w, h.area.s],
        [h.area.e, h.area.n],
      ],
      { padding: 40, maxZoom: 7, duration: 1500 },
    );
    map.once("moveend", () => {
      if (turn === latest) store.setArea(h.area, ids);
    });
  });

  // Anything that changes the area or the layers moves the mark.
  store.onChange(mark);
  return { render };
}
