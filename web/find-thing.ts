/**
 * "Find a thing" (docs/features/feature-search.md, ADR 0046): the panel's second search mode, over the titles of all
 * features. The index is fetched on first use, one small file per query (see web/lib/search.ts).
 */
import type { Map as MapLibre } from "maplibre-gl";
import { colorOf, type LayerStore } from "./layers.ts";
import { fmtNumber, layerText, t } from "./lib/i18n.ts";
import { spotOf } from "./lib/mapdata.ts";
import { queryFile, rank, type SearchIndexFile, type ShardFile, type Thing } from "./lib/search.ts";
import type { Popups } from "./popup.ts";
import { esc } from "./util.ts";

/** Typing pauses this long before a search starts. */
const WAIT_MS = 180;

let indexFile: Promise<SearchIndexFile> | undefined;
const buckets = new Map<number, Promise<ShardFile>>();

const getJson = <T>(url: string): Promise<T> =>
  // Revalidated like the map files, so the index and the details come from the same build.
  fetch(url, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

/** search/index.json, fetched once; a failure is forgotten so that the next try asks again. */
export function searchIndex(): Promise<SearchIndexFile> {
  indexFile ??= getJson<SearchIndexFile>("data/search/index.json");
  indexFile.catch(() => {
    indexFile = undefined;
  });
  return indexFile;
}

function bucket(n: number): Promise<ShardFile> {
  let file = buckets.get(n);
  if (!file) {
    file = getJson<ShardFile>(`data/search/${n}.json`);
    file.catch(() => buckets.delete(n));
    buckets.set(n, file);
  }
  return file;
}

export type Found = { things: Thing[]; total: number } | { tooShort: true };

/** The things whose titles fit `query`, best first; `tooShort` while the query cannot pick an index file yet. */
export async function searchThings(query: string, limit?: number): Promise<Found> {
  const index = await searchIndex();
  const n = queryFile(query, new Set(index.split));
  if (n === undefined) return { tooShort: true };
  return rank(await bucket(n), query, { limit });
}

export interface FindThing {
  /** Writes the texts that depend on the language again. */
  retranslate(): void;
}

export function setupFindThing({
  panel,
  store,
  map,
  popups,
  onFly,
}: {
  panel: HTMLElement;
  store: LayerStore;
  map: MapLibre;
  popups: Popups;
  onFly: () => void;
}): FindThing {
  const modes = [...panel.querySelectorAll<HTMLButtonElement>("[data-find-mode]")];
  const layerField = document.getElementById("layer-field")!;
  const field = document.getElementById("find-field")!;
  const input = document.getElementById("find-input") as HTMLInputElement;
  const status = document.getElementById("find-status")!;
  const list = document.getElementById("find-list")!;
  let things: Thing[] = [];
  let active = -1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Only the newest search may write its result. */
  let turn = 0;
  /** What the status says, kept as a function of the language. */
  let message: () => string = () => "";

  function say(text: () => string) {
    message = text;
    status.textContent = text();
  }

  function render() {
    list.innerHTML = things
      .map((x, i) => {
        const s = store.byId.get(x.layer)!;
        return `<div id="find-${i}" role="option" aria-selected="${i === active}" class="find-item${i === active ? " active" : ""}" data-at="${i}" style="--c:${colorOf(s)}">
          <span class="dot"></span>
          <span class="find-title">${esc(x.title)}</span>
          <span class="find-layer">${esc(layerText(s).name)}</span>
        </div>`;
      })
      .join("");
    input.setAttribute("aria-expanded", String(things.length > 0));
    if (active >= 0) {
      input.setAttribute("aria-activedescendant", `find-${active}`);
      document.getElementById(`find-${active}`)?.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function clear() {
    things = [];
    active = -1;
    render();
  }

  async function hint() {
    say(() => "");
    try {
      const { n } = await searchIndex();
      say(() => t("find.hint", { count: fmtNumber(n) }));
    } catch {
      say(() => t("find.failed"));
    }
  }

  async function search() {
    const q = input.value.trim();
    const mine = ++turn;
    if (q === "") {
      clear();
      void hint();
      return;
    }
    say(() => t("find.searching"));
    try {
      const found = await searchThings(q);
      if (mine !== turn) return;
      if ("tooShort" in found) {
        clear();
        // One letter says nothing yet; two letters of a crowded start such as "ca" need a third.
        if (q.length < 2) void hint();
        else say(() => t("find.longer"));
        return;
      }
      things = found.things.filter((x) => store.byId.has(x.layer));
      active = -1;
      render();
      say(() =>
        things.length === 0
          ? t("find.none", { q })
          : found.total > things.length
            ? t("find.showing", { shown: fmtNumber(things.length), total: fmtNumber(found.total) })
            : t("panel.found", { count: fmtNumber(found.total) }),
      );
    } catch {
      if (mine !== turn) return;
      clear();
      say(() => t("find.failed"));
    }
  }

  /** Switches the layer on, flies to the feature and opens its popup, as if it had been clicked. */
  async function open(x: Thing) {
    popups.close();
    // The index knows the latest data, and the feature may be outside a filter: show it as it is.
    if (store.day) await store.setDay(undefined);
    store.setOnlyNew(false);
    if (store.area) store.setArea(undefined);
    await store.show(x.layer);
    const file = store.loaded.get(x.layer)?.file;
    const at = file && spotOf(file, x.index);
    if (!at) {
      say(() => t("find.failed"));
      return;
    }
    onFly();
    map.flyTo({ center: at, zoom: Math.max(map.getZoom(), 7), speed: 1.2 });
    popups.open(at, x.layer, x.index);
  }

  function move(by: number) {
    if (things.length === 0) return;
    active = (active + by + things.length) % things.length;
    render();
  }

  function setMode(mode: "layers" | "things") {
    const finding = mode === "things";
    panel.classList.toggle("finding", finding);
    layerField.hidden = finding;
    field.hidden = !finding;
    for (const b of modes) b.setAttribute("aria-pressed", String(b.dataset.findMode === mode));
    if (finding) {
      input.focus();
      if (things.length === 0) void hint();
    }
  }
  for (const b of modes) b.addEventListener("click", () => setMode(b.dataset.findMode as "layers" | "things"));

  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(search, WAIT_MS);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") move(1);
    else if (e.key === "ArrowUp") move(-1);
    else if (e.key === "Enter") {
      clearTimeout(timer);
      if (things.length > 0) void open(things[Math.max(active, 0)]);
      else void search();
    } else if (e.key === "Escape") {
      if (input.value === "") return;
      input.value = "";
      void search();
    } else return;
    e.preventDefault();
    // Keeps Escape from also ending the tour or closing a popup.
    e.stopPropagation();
  });
  // Pressing on the list keeps the focus in the field; click, not mousedown, picks (a tap must not reach the map).
  list.addEventListener("mousedown", (e) => e.preventDefault());
  list.addEventListener("click", (e) => {
    const at = (e.target as HTMLElement).closest<HTMLElement>("[data-at]")?.dataset.at;
    if (at !== undefined) void open(things[Number(at)]);
  });

  return {
    retranslate() {
      status.textContent = message();
      if (things.length > 0) render();
    },
  };
}
