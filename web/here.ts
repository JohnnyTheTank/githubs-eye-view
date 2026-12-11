/** "Only what's here": the Area filter's button under the place search (docs/features/area-filter.md, ADR 0037). */
import type { Map as MapLibre } from "maplibre-gl";
import type { LayerStore } from "./layers.ts";
import type { Area } from "./lib/area.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { t } from "./lib/i18n.ts";

/** Further out, the visible part of the globe is no rectangle worth filtering by. */
export const MIN_ZOOM = 4;

export interface Here {
  /** Back to everywhere, with the layers that were on before the first filter. */
  off(): void;
  /** Filters every layer with data to an area, by default the visible one, as the button does. */
  on(area?: Area): void;
  /** Labels again in the language now in force. */
  render(): void;
}

/** The part of the map the visitor sees: the canvas without the panel's padding, in degrees. */
export function visibleArea(map: MapLibre): Area {
  const canvas = map.getCanvas();
  const { top = 0, right = 0, bottom = 0, left = 0 } = map.getPadding();
  const pad = { top, right, bottom, left };
  const xs = [pad.left, (pad.left + canvas.clientWidth - pad.right) / 2, canvas.clientWidth - pad.right];
  const ys = [pad.top, (pad.top + canvas.clientHeight - pad.bottom) / 2, canvas.clientHeight - pad.bottom];
  // The corners and the middles of the edges.
  const points = xs.flatMap((x) => ys.map((y) => map.unproject([x, y]).wrap()));
  const lons = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  let w = Math.min(...lons);
  let e = Math.max(...lons);
  // Wider than half the world in a view this close means the view crosses the antimeridian.
  if (e - w > 180) {
    w = Math.min(...lons.filter((x) => x >= 0));
    e = Math.max(...lons.filter((x) => x < 0));
  }
  return { w, s: Math.max(-90, Math.min(...lats)), e, n: Math.min(90, Math.max(...lats)) };
}

export function setupHere(
  button: HTMLButtonElement,
  { map, store, layers }: { map: MapLibre; store: LayerStore; layers: LayerEntry[] },
): Here {
  const withData = layers.filter((s) => s.count > 0).map((s) => s.id);
  /** The layers on before the first filter; undefined when the filter came from a link. */
  let before: string[] | undefined;
  const label = button.querySelector(".here-label")!;

  /** The camera when the filter was set: a link's area fits another screen than this one, so the area itself won't do. */
  const camera = () =>
    `${map.getZoom().toFixed(2)}/${map
      .getCenter()
      .wrap()
      .toArray()
      .map((x) => x.toFixed(4))}`;
  let filtered: { area: Area; camera: string } | undefined;
  /** Whether the visitor has moved away from where the filter was set. */
  const moved = () => !!filtered && map.getZoom() >= MIN_ZOOM && camera() !== filtered.camera;

  function render() {
    const close = map.getZoom() >= MIN_ZOOM;
    const again = moved();
    button.setAttribute("aria-pressed", String(!!store.area && !again));
    button.disabled = !store.area && !close;
    button.classList.toggle("again", again);
    label.textContent = t(again ? "here.again" : "here.label");
    // Idle, the button is an icon: its name and tooltip say what it does.
    button.setAttribute("aria-label", label.textContent);
    button.dataset.tip = t(
      button.disabled ? "here.tipZoom" : store.area && !again ? "here.tipOff" : again ? "here.tipAgain" : "here.label",
    );
  }

  function off() {
    const own = before;
    before = undefined;
    if (own) store.only(own);
    else store.setArea(undefined);
  }

  function on(area = visibleArea(map)) {
    before ??= [...store.enabled];
    store.setArea(area, withData);
  }

  button.addEventListener("click", () => {
    if (store.area && !moved()) return off();
    if (map.getZoom() < MIN_ZOOM) return;
    on();
  });
  map.on("moveend", render);
  store.onChange(() => {
    // Highlights, a theme, the tour and the like end the filter, and the layers from before are history.
    if (!store.area) before = undefined;
    if (store.area !== filtered?.area) filtered = store.area && { area: store.area, camera: camera() };
    render();
  });
  render();
  return { off, on, render };
}
