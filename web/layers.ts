/** Owns the data layers on the map: which are on, loading them, drawing them, removing them. */
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibre } from "maplibre-gl";
import { CATEGORY_COLORS } from "./config.ts";
import { type Area, filterToArea } from "./lib/area.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { forScheme } from "./lib/colour.ts";
import { dataRoot, decodeLayer, type MapFile, type Range, randomSpot } from "./lib/mapdata.ts";

const PARALLEL_DOWNLOADS = 6;
/** Above this many layers the glow halos are hidden: they double the drawing work and blur into noise. */
const HALO_LIMIT = 60;
const SUFFIXES = ["halo", "core", "heat", "line", "fill", "outline"] as const;

export type Bounds = [[number, number], [number, number]];

/** The colour a layer is drawn with in the colour scheme on screen (docs/features/colour-scheme.md). */
export function colorOf(s: LayerEntry): string {
  return forScheme(s.color ?? CATEGORY_COLORS[s.category], scheme());
}

/** The scheme the page shows: set before the first paint by index.html, kept by scheme.ts. */
const scheme = () => (document.documentElement.dataset.scheme === "light" ? "light" : "dark");

/** What the data layers draw that is not the layer's own colour. */
const INK = {
  dark: { stroke: "#0b0f17", heatPeak: "#ffffff" },
  light: { stroke: "#ffffff", heatPeak: "#0f1a2a" },
};

function heatColor(color: string): ExpressionSpecification {
  return [
    "interpolate",
    ["linear"],
    ["heatmap-density"],
    0,
    "rgba(0,0,0,0)",
    0.3,
    `${color}55`,
    0.7,
    `${color}bb`,
    1,
    INK[scheme()].heatPeak,
  ];
}

export interface Drawn {
  count: number;
  bounds?: Bounds;
  /** How a value shows: as the size of a dot, or as the opacity of an area. */
  shape?: "dots" | "areas";
  ranges?: (Range | null)[];
  file: MapFile;
  /** The day `file` belongs to; while another day loads, the map still shows this one. */
  day: string | undefined;
}

export class LayerStore {
  readonly enabled = new Set<string>();
  /** id → feature count, bounding box and size key of what is on the map. */
  readonly loaded = new Map<string, Drawn>();
  readonly loading = new Set<string>();
  /** Show only what is new since yesterday. */
  onlyNew = false;
  /** Show only what lies in this area (docs/features/area-filter.md); undefined means everywhere. */
  area: Area | undefined;
  /** Layers switched on by the area filter: they go again once loaded if nothing of them lies in the area. */
  private prune = new Set<string>();
  /** The past day on the map (docs/features/time-slider.md); undefined means the latest data. */
  day: string | undefined;
  private idlers: (() => void)[] = [];
  private queue: string[] = [];
  private active = 0;
  /** Downloads of the current batch, for the progress bar. */
  private batch = { total: 0, done: 0 };
  private waiting = new Map<string, (() => void)[]>();
  private listeners: (() => void)[] = [];
  private notifyQueued = false;
  /** The style layers that react to the pointer, kept between draws: the hover test asks every frame. */
  private pointerLayers: string[] | undefined;

  constructor(
    private map: MapLibre,
    readonly byId: Map<string, LayerEntry>,
    private styleReady: Promise<void>,
  ) {}

  onChange(fn: () => void) {
    this.listeners.push(fn);
  }

  get progress() {
    return this.batch;
  }

  /** Coalesced to one call per frame: switching on hundreds of layers must not redraw the panel hundreds of times. */
  private notify() {
    if (this.notifyQueued) return;
    this.notifyQueued = true;
    requestAnimationFrame(() => {
      this.notifyQueued = false;
      for (const fn of this.listeners) fn();
    });
  }

  set(ids: Iterable<string>, on: boolean) {
    for (const id of ids) {
      if (on) this.add(id);
      else this.remove(id);
    }
    this.updateHalos();
    this.notify();
  }

  /** Filters every layer down to what is new, or back to everything. */
  setOnlyNew(on: boolean) {
    if (this.onlyNew === on) return;
    this.onlyNew = on;
    // Only the latest data knows what is new; and what is new is shown everywhere.
    if (on) {
      void this.setDay(undefined);
      this.area = undefined;
      this.prune.clear();
    }
    this.refilter();
  }

  /**
   * Filters every layer down to what lies in `area`, or back to everywhere. With `ids`, exactly these layers are put
   * on the map, and those of them with nothing in the area leave it again once loaded.
   */
  setArea(area: Area | undefined, ids?: string[]) {
    if (area) this.onlyNew = false;
    this.area = area;
    this.prune.clear();
    if (ids) {
      const wanted = new Set(ids);
      this.set(
        [...this.enabled].filter((id) => !wanted.has(id)),
        false,
      );
      for (const id of ids) if (area && !this.loaded.has(id)) this.prune.add(id);
      this.set(ids, true);
    }
    this.refilter();
    // Layers already on the map that have nothing here go at once.
    if (ids && area)
      this.set(
        [...this.loaded.entries()].filter(([, d]) => d.count === 0).map(([id]) => id),
        false,
      );
  }

  private refilter() {
    for (const [id, drawn] of this.loaded) {
      const data = this.dataFor(drawn.file);
      this.map.getSource<GeoJSONSource>(id)?.setData(data as any);
      drawn.count = this.countOf(drawn.file, data);
    }
    this.notify();
  }

  /** Shows another day, and resolves once every layer on the map has changed. */
  setDay(day: string | undefined): Promise<void> {
    if (day !== this.day) {
      this.day = day;
      if (day) this.setOnlyNew(false);
      for (const id of this.loaded.keys()) this.enqueue(id);
      this.pump();
      this.notify();
    }
    return this.idle();
  }

  /** Resolves once nothing is loading any more. */
  idle(): Promise<void> {
    if (this.active === 0 && this.queue.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.idlers.push(resolve));
  }

  private dataFor(file: MapFile) {
    const all = decodeLayer(file);
    const fresh = this.onlyNew ? { ...all, features: all.features.filter((f) => f.properties?.n) } : all;
    return this.area ? filterToArea(fresh, this.area) : fresh;
  }

  /** How many features show; `data` is what `dataFor` made of the file, needed while an area is set. */
  private countOf(file: MapFile, data: { features: unknown[] }): number {
    if (this.area) return data.features.length;
    return this.onlyNew ? (file.new?.length ?? 0) : file.n;
  }

  /** Makes exactly these layers visible, with everything in them, everywhere. */
  only(ids: string[]) {
    this.setOnlyNew(false);
    if (this.area) this.setArea(undefined);
    const wanted = new Set(ids);
    this.set(
      [...this.enabled].filter((id) => !wanted.has(id)),
      false,
    );
    this.set(ids, true);
  }

  /** Switches a layer on and resolves once it is drawn. */
  show(id: string): Promise<void> {
    this.set([id], true);
    if (this.loaded.has(id)) return Promise.resolve();
    return new Promise((resolve) => this.waiting.set(id, [...(this.waiting.get(id) ?? []), resolve]));
  }

  private add(id: string) {
    if (this.enabled.has(id) || !this.byId.get(id)?.count) return;
    this.enabled.add(id);
    if (this.loaded.has(id)) return;
    this.enqueue(id);
    this.pump();
  }

  private enqueue(id: string) {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    this.queue.push(id);
    this.batch.total++;
  }

  private remove(id: string) {
    if (!this.enabled.delete(id)) return;
    this.prune.delete(id);
    const queued = this.queue.indexOf(id);
    if (queued >= 0) {
      this.queue.splice(queued, 1);
      this.loading.delete(id);
      this.batch.total--;
    }
    this.undraw(id);
    this.loaded.delete(id);
    // Whoever waited for it to be drawn learns that it will not be: there is nothing to zoom to.
    for (const resolve of this.waiting.get(id) ?? []) resolve();
    this.waiting.delete(id);
  }

  private undraw(id: string) {
    this.pointerLayers = undefined;
    for (const s of SUFFIXES) if (this.map.getLayer(`${id}::${s}`)) this.map.removeLayer(`${id}::${s}`);
    if (this.map.getSource(id)) this.map.removeSource(id);
  }

  private pump() {
    while (this.active < PARALLEL_DOWNLOADS && this.queue.length > 0) {
      const id = this.queue.shift()!;
      this.active++;
      void this.load(id).finally(() => {
        this.active--;
        this.loading.delete(id);
        this.batch.done++;
        if (this.active === 0 && this.queue.length === 0) {
          this.batch = { total: 0, done: 0 };
          for (const resolve of this.idlers.splice(0)) resolve();
        }
        for (const resolve of this.waiting.get(id) ?? []) resolve();
        this.waiting.delete(id);
        this.notify();
        this.pump();
      });
    }
  }

  private async load(id: string): Promise<void> {
    const s = this.byId.get(id)!;
    const day = this.day;
    try {
      // Revalidated like layers.json, so map file and popup details come from the same build.
      const [res] = await Promise.all([
        fetch(`${dataRoot(day)}/map/${id}.json`, { cache: "no-cache" }),
        this.styleReady,
      ]);
      // A past day lacks the layers that had no data then.
      if (!res.ok && !(day && res.status === 404)) throw new Error(`HTTP ${res.status}`);
      const file: MapFile = res.ok ? await res.json() : { n: 0 };
      if (!this.enabled.has(id)) return;
      // Another day was picked while this one was loading.
      if (day !== this.day) return await this.load(id);
      const data = this.dataFor(file);
      if (this.prune.delete(id) && this.area && data.features.length === 0) {
        this.remove(id);
        return;
      }
      if (this.map.getSource(id)) this.update(s, file, day, data);
      else this.draw(s, file, day, data);
    } catch (e) {
      console.warn(`could not load ${id}`, e);
      // A layer already on the map stays chosen; it just shows nothing until it can be loaded.
      if (this.loaded.has(id) && this.enabled.has(id)) this.update(s, { n: 0 }, day, this.dataFor({ n: 0 }));
      else this.remove(id);
    }
  }

  /** Swaps the data of a layer on the map; redraws it when the other day has other kinds of geometry. */
  private update(s: LayerEntry, file: MapFile, day: string | undefined, data: ReturnType<LayerStore["dataFor"]>) {
    const kinds = (f: MapFile) => `${!!f.pt} ${!!f.ln} ${!!f.pg}`;
    if (kinds(file) !== kinds(this.loaded.get(s.id)!.file)) {
      this.undraw(s.id);
      this.draw(s, file, day, data);
      return;
    }
    this.map.getSource<GeoJSONSource>(s.id)!.setData(data as any);
    this.loaded.set(s.id, this.describe(s, file, day, data));
  }

  private describe(s: LayerEntry, file: MapFile, day: string | undefined, data: { features: unknown[] }): Drawn {
    const shape = s.style === "heat" ? undefined : file.pt ? "dots" : file.pg ? "areas" : undefined;
    return { count: this.countOf(file, data), bounds: boundsOf(file), shape, ranges: file.r, file, day };
  }

  private updateHalos() {
    const visibility = this.enabled.size > HALO_LIMIT ? "none" : "visible";
    for (const id of this.loaded.keys()) {
      const layer = `${id}::halo`;
      if (this.map.getLayer(layer)) this.map.setLayoutProperty(layer, "visibility", visibility);
    }
  }

  private draw(s: LayerEntry, file: MapFile, day: string | undefined, data: ReturnType<LayerStore["dataFor"]>) {
    this.pointerLayers = undefined;
    const map = this.map;
    map.addSource(s.id, { type: "geojson", data: data as any });
    this.loaded.set(s.id, this.describe(s, file, day, data));
    const color = colorOf(s);
    const dense = file.n > 1500;
    const manyLines = (file.ln?.length ?? 0) > 300;

    if (s.style === "heat") {
      map.addLayer({
        id: `${s.id}::heat`,
        type: "heatmap",
        source: s.id,
        maxzoom: 12,
        paint: {
          "heatmap-weight": ["+", 0.3, ["get", "_v"]],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 0, 0.6, 9, 2],
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 4, 9, 22],
          "heatmap-color": heatColor(color),
          "heatmap-opacity": 0.85,
        },
      });
    }
    if (file.pg) {
      map.addLayer({
        id: `${s.id}::fill`,
        type: "fill",
        source: s.id,
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": color, "fill-opacity": ["+", 0.18, ["*", 0.4, ["get", "_v"]]] },
      });
      map.addLayer({
        id: `${s.id}::outline`,
        type: "line",
        source: s.id,
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "line-color": color, "line-width": 0.8, "line-opacity": 0.8 },
      });
    }
    if (file.ln) {
      map.addLayer({
        id: `${s.id}::line`,
        type: "line",
        source: s.id,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": color,
          // Route networks have hundreds of lines: draw them thin and faint so the points stay visible.
          "line-width": ["interpolate", ["linear"], ["zoom"], 1, manyLines ? 0.6 : 1.2, 8, manyLines ? 1.8 : 3],
          "line-opacity": manyLines ? 0.35 : 0.85,
        },
      });
    }
    if (s.style !== "heat" && file.pt) {
      // "zoom" must be the input of the top-level interpolate, so the per-feature factor goes into each stop.
      const stops = dense ? [1, 1.2, 6, 3, 12, 6] : [1, 2.2, 6, 5, 12, 9];
      const radius = (factor: ExpressionSpecification): ExpressionSpecification => [
        "interpolate",
        ["linear"],
        ["zoom"],
        stops[0],
        ["*", stops[1], factor],
        stops[2],
        ["*", stops[3], factor],
        stops[4],
        ["*", stops[5], factor],
      ];
      map.addLayer({
        id: `${s.id}::halo`,
        type: "circle",
        source: s.id,
        filter: ["==", ["geometry-type"], "Point"],
        layout: { visibility: this.enabled.size > HALO_LIMIT ? "none" : "visible" },
        paint: {
          "circle-color": color,
          "circle-radius": radius(["+", 1.8, ["*", 3, ["get", "_v"]]]),
          "circle-opacity": dense ? 0.07 : 0.14,
          "circle-blur": 1,
        },
      });
      map.addLayer({
        id: `${s.id}::core`,
        type: "circle",
        source: s.id,
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-color": color,
          "circle-radius": radius(["+", 0.7, ["*", 1.3, ["get", "_v"]]]),
          "circle-opacity": 0.92,
          "circle-stroke-color": INK[scheme()].stroke,
          "circle-stroke-width": dense ? 0 : 0.6,
        },
      });
    }
  }

  /** Draws every layer on the map again in the colours of the scheme now on screen. */
  recolour() {
    const map = this.map;
    const set = map.setPaintProperty as (layer: string, property: string, value: unknown) => void;
    const paint = (layer: string, property: string, value: unknown) => {
      if (map.getLayer(layer)) set.call(map, layer, property, value);
    };
    for (const id of this.loaded.keys()) {
      const color = colorOf(this.byId.get(id)!);
      paint(`${id}::heat`, "heatmap-color", heatColor(color));
      paint(`${id}::fill`, "fill-color", color);
      paint(`${id}::outline`, "line-color", color);
      paint(`${id}::line`, "line-color", color);
      paint(`${id}::halo`, "circle-color", color);
      paint(`${id}::core`, "circle-color", color);
      paint(`${id}::core`, "circle-stroke-color", INK[scheme()].stroke);
    }
    this.notify();
  }

  /** The day whose data a layer on the map shows: not always `day`, while another day is loading. */
  dayOf(id: string): string | undefined {
    return this.loaded.get(id)?.day ?? this.day;
  }

  /** A random feature of a layer that is on the map. */
  randomSpot(id: string) {
    const drawn = this.loaded.get(id);
    return drawn ? randomSpot(drawn.file) : null;
  }

  /** Layer ids that react to the pointer. */
  interactive(): string[] {
    this.pointerLayers ??= [...this.loaded.keys()].flatMap((id) =>
      [`${id}::core`, `${id}::line`, `${id}::fill`].filter((l) => this.map.getLayer(l)),
    );
    return this.pointerLayers;
  }
}

/** Bounding box from points and the first vertex of every line part and polygon ring. */
function boundsOf(file: MapFile): Bounds | undefined {
  let [w, s, e, n] = [180, 90, -180, -90];
  const see = (x: number, y: number) => {
    w = Math.min(w, x / 10_000);
    e = Math.max(e, x / 10_000);
    s = Math.min(s, y / 10_000);
    n = Math.max(n, y / 10_000);
  };
  const c = file.pt?.c ?? [];
  for (let i = 0; i < c.length; i += 2) see(c[i], c[i + 1]);
  const walk = (deltas: number[]) => {
    let x = 0;
    let y = 0;
    for (let i = 0; i < deltas.length; i += 2) {
      x += deltas[i];
      y += deltas[i + 1];
      see(x, y);
    }
  };
  for (const [, , parts] of file.ln ?? []) parts.forEach(walk);
  for (const [, , polys] of file.pg ?? []) for (const rings of polys) rings.forEach(walk);
  return w <= e
    ? [
        [w, s],
        [e, n],
      ]
    : undefined;
}
