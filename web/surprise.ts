/** "Surprise me": fly to a random thing from a random layer and open it. */
import type { Map as MapLibre } from "maplibre-gl";
import type { LayerStore } from "./layers.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import type { Popups } from "./popup.ts";

export function setupSurprise(
  button: HTMLButtonElement,
  {
    map,
    store,
    popups,
    layers,
    onFly,
  }: {
    map: MapLibre;
    store: LayerStore;
    popups: Popups;
    layers: LayerEntry[];
    onFly: () => void;
  },
) {
  const candidates = layers.filter((s) => s.count > 0);
  /** The layer the last surprise switched on; it goes again with the next one, so they do not pile up. */
  let added: string | undefined;
  let latest = 0;

  button.addEventListener("click", async () => {
    const turn = ++latest;
    const s = candidates[Math.floor(Math.random() * candidates.length)];
    if (!s) return;
    if (added && added !== s.id) store.set([added], false);
    if (added !== s.id) added = store.enabled.has(s.id) ? undefined : s.id;
    popups.close();
    store.setOnlyNew(false);
    // The surprise may be anywhere in the world.
    if (store.area) store.setArea(undefined);
    await store.show(s.id);
    const spot = store.randomSpot(s.id);
    if (turn !== latest || !spot) return;
    onFly();
    map.flyTo({ center: spot.at, zoom: 5, speed: 0.9 });
    popups.open(spot.at, s.id, spot.index);
  });
}
