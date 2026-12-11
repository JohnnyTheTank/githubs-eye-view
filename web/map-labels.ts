/**
 * MapLibre names its own buttons in English. This gives the map and its controls names in the UI language
 * (docs/features/list-view.md, WCAG 3.1.2), now and after every change of language.
 */
import type { Map as MapLibre } from "maplibre-gl";
import { t } from "./lib/i18n.ts";

export function setupMapLabels(map: MapLibre) {
  const name = (selector: string, text: string) => {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      el.setAttribute("aria-label", text);
      el.title = text;
    }
  };
  /** The globe button says what it would do: it is named from the projection that is on. */
  const globe = () =>
    name(
      ".maplibregl-ctrl-globe, .maplibregl-ctrl-globe-enabled",
      t(map.getProjection()?.type === "globe" ? "map.globeOff" : "map.globeOn"),
    );

  function render() {
    map.getCanvas().setAttribute("aria-label", t("map.label"));
    name(".maplibregl-ctrl-zoom-in", t("map.zoomIn"));
    name(".maplibregl-ctrl-zoom-out", t("map.zoomOut"));
    name(".maplibregl-ctrl-compass", t("map.compass"));
    globe();
  }
  // MapLibre writes the globe button's title again on every click, after this runs.
  document
    .querySelector(".maplibregl-ctrl-globe, .maplibregl-ctrl-globe-enabled")
    ?.addEventListener("click", () => requestAnimationFrame(globe));
  // The globe button is the one MapLibre draws once the style has loaded.
  map.on("style.load", render);
  render();
  return { render };
}
