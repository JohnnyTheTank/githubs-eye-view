/**
 * Agent tools (docs/features/agent-tools.md, ADR 0039): registers the tools of web/lib/agent-tools.ts with WebMCP, so an
 * AI agent in the browser can work the map through the same actions as the panel and the toolbar. Loaded only in
 * browsers that offer WebMCP.
 */
import type { Map as MapLibre } from "maplibre-gl";
import { THEMES } from "../collector/lib/themes.ts";
import { FEATURED } from "./config.ts";
import { searchThings } from "./find-thing.ts";
import { type Here, MIN_ZOOM, visibleArea } from "./here.ts";
import type { LayerStore } from "./layers.ts";
import {
  describeFeature,
  describeLayer,
  type LayerChoice,
  type Pick,
  PRESETS,
  parseArea,
  parseDay,
  pickFeatures,
  resolveLayers,
  suggest,
  TOOLS,
} from "./lib/agent-tools.ts";
import type { Area } from "./lib/area.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { decodeLayer, type Feature, type MapFile } from "./lib/mapdata.ts";
import { parsePhoton, photonUrl } from "./lib/places.ts";
import { matches } from "./panel.ts";
import { details, type Popups } from "./popup.ts";

/** WebMCP as far as this file uses it; the DOM library has no types for it yet. */
interface ModelContext {
  registerTool(tool: Record<string, unknown>, options?: { signal?: AbortSignal }): unknown;
}

/**
 * The spec's `document.modelContext`, or `navigator.modelContext` of Chrome's early preview and of polyfills. The
 * preview wants results as MCP content; the spec turns any value into JSON itself.
 */
export function modelContext(): { context: ModelContext; mcpResults: boolean } | undefined {
  const doc = (document as { modelContext?: ModelContext }).modelContext;
  if (doc) return { context: doc, mcpResults: false };
  const nav = (navigator as { modelContext?: ModelContext }).modelContext;
  return nav ? { context: nav, mcpResults: true } : undefined;
}

export interface AgentDeps {
  map: MapLibre;
  store: LayerStore;
  popups: Popups;
  here: Here;
  tour: { start(): void };
  layers: LayerEntry[];
  /** Past days with data, oldest first. */
  days: string[];
  /** Switches a layer on and frames it, like the panel's zoom button; false when there was nothing to frame. */
  zoomTo(id: string): Promise<boolean>;
  /** A link to what is on screen now. */
  shareLink(): string;
  /** Called before the camera moves: on a phone the panel makes room. */
  onFly(): void;
}

/** With more layers on than this, get_view lists their ids and counts without names. */
const NAMED_LIMIT = 60;

export function setupAgentTools(deps: AgentDeps) {
  const found = modelContext();
  if (!found) return;
  const { map, store, popups, here, layers, days } = deps;
  const byId = new Map(layers.map((l) => [l.id, l]));

  /** Resolves when the camera stops, or after a while when it never started. */
  const settled = () =>
    new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        map.off("moveend", done);
        resolve();
      }, 6000);
      map.once("moveend", done);
    });

  /** Decoding a big layer takes a moment; a file never changes once loaded, so each is decoded once. */
  const decoded = new WeakMap<MapFile, Feature[]>();
  const featuresOf = (id: string): Feature[] => {
    const file = store.loaded.get(id)?.file;
    if (!file) return [];
    let features = decoded.get(file);
    if (!features) {
      features = decodeLayer(file).features;
      decoded.set(file, features);
    }
    return features;
  };

  const known = (id: string) => {
    if (byId.has(id)) return id;
    const close = suggest(id, layers);
    throw new Error(`Unknown layer "${id}".${close.length ? ` Did you mean: ${close.join(", ")}?` : ""}`);
  };

  const view = () => {
    const c = map.getCenter().wrap();
    const shown = [...store.enabled].map((id) => ({
      id,
      ...(store.enabled.size <= NAMED_LIMIT && { name: byId.get(id)?.name }),
      // Still loading: not known yet.
      features: store.loaded.get(id)?.count ?? null,
    }));
    const a = store.area;
    return {
      camera: {
        lat: round(c.lat),
        lon: round(c.lng),
        zoom: Math.round(map.getZoom() * 100) / 100,
        bearing: Math.round(map.getBearing()),
        pitch: Math.round(map.getPitch()),
      },
      layers: shown,
      loading: store.loading.size,
      only_new: store.onlyNew,
      area: a ? { west: a.w, south: a.s, east: a.e, north: a.n } : null,
      day: store.day ?? "latest",
      past_days: days,
      link: deps.shareLink(),
    };
  };

  const featureDetails = (pick: Pick) => {
    const layer = byId.get(pick.layer)!;
    const day = store.dayOf(pick.layer);
    return details({ layer: pick.layer, index: pick.index, day })
      .catch(() => ({}))
      .then((props) => describeFeature(pick, props, layer, day));
  };

  const run: Record<string, (args: any) => Promise<unknown> | unknown> = {
    list_layers(args: { query?: string; theme?: string; shown_only?: boolean }) {
      const list = layers.filter(
        (l) =>
          (!args.query || matches(l, args.query)) &&
          (!args.theme || l.theme === args.theme) &&
          (!args.shown_only || store.enabled.has(l.id)),
      );
      return {
        layers: list.map((l) => describeLayer(l, store.enabled.has(l.id))),
        themes: Object.entries(THEMES).map(([id, t]) => ({ id, label: t.label })),
        presets: PRESETS,
      };
    },

    get_view: view,

    async show_layers(args: LayerChoice & { mode?: "replace" | "add" | "remove" }) {
      if (!args.layers?.length && !args.theme && !args.preset) throw new Error("Give layers, a theme or a preset.");
      const { ids, unknown, empty } = resolveLayers(args, layers, FEATURED);
      if (unknown.length > 0) known(unknown[0]);
      const mode = args.mode ?? "replace";
      if (mode === "replace") store.only(ids);
      else store.set(ids, mode === "add");
      await store.idle();
      return { ...view(), ...(empty.length > 0 && { without_data: empty }) };
    },

    async fly_to(args: { place?: string; lat?: number; lon?: number; zoom?: number; layer?: string }) {
      if (args.layer) {
        const id = known(args.layer);
        deps.onFly();
        // A layer without features has nothing to frame, and the camera stays.
        if (await deps.zoomTo(id)) await settled();
        return view();
      }
      if (args.place) {
        const res = await fetch(photonUrl(args.place, 1));
        if (!res.ok) throw new Error("The place search is unavailable right now.");
        const place = parsePhoton(await res.json())[0];
        if (!place) throw new Error(`No place found for "${args.place}".`);
        deps.onFly();
        const stop = settled();
        if (place.bbox) map.fitBounds(place.bbox, { padding: 60, maxZoom: Math.max(place.zoom, 12), duration: 2000 });
        else map.flyTo({ center: place.center, zoom: args.zoom ?? place.zoom, speed: 1.2 });
        await stop;
        return { place: [place.label, place.detail].filter(Boolean).join(", "), ...view() };
      }
      if (args.lat === undefined || args.lon === undefined) throw new Error("Give a place, lat and lon, or a layer.");
      deps.onFly();
      const stop = settled();
      map.flyTo({ center: [args.lon, args.lat], zoom: args.zoom ?? map.getZoom(), speed: 1.2 });
      await stop;
      return view();
    },

    async set_filters(args: {
      only_new?: boolean;
      area?: "visible" | "off" | { west: number; south: number; east: number; north: number };
      keep_layers?: boolean;
      day?: string;
    }) {
      // The day first: it would end the only-new filter set after it.
      if (args.day !== undefined) await store.setDay(parseDay(args.day, days));
      if (args.area === "off") here.off();
      else if (args.area !== undefined) {
        let area: Area;
        if (args.area === "visible") {
          if (map.getZoom() < MIN_ZOOM) throw new Error(`Zoom in to ${MIN_ZOOM} or closer first, or give a box.`);
          area = visibleArea(map);
        } else area = parseArea(args.area);
        if (args.keep_layers) store.setArea(area);
        else here.on(area);
      }
      if (args.only_new !== undefined) {
        if (args.only_new && store.area) here.off();
        store.setOnlyNew(args.only_new);
      }
      await store.idle();
      return view();
    },

    async find_features(args: {
      layers?: string[];
      near?: { lat: number; lon: number; radius_km?: number };
      in_view?: boolean;
      new_only?: boolean;
      sort?: "nearest" | "largest";
      limit?: number;
    }) {
      const ids = args.layers?.length ? args.layers.map(known) : [...store.enabled];
      if (ids.length === 0) throw new Error("No layers on the map: show some first, or name them in layers.");
      await Promise.all(ids.map((id) => store.show(id)));
      const area = args.in_view ? visibleArea(map) : store.area;
      const picks = pickFeatures(
        ids.map((id) => ({ layer: id, features: featuresOf(id) })),
        { near: args.near, area, newOnly: args.new_only ?? store.onlyNew, sort: args.sort, limit: args.limit },
      );
      return { features: await Promise.all(picks.map(featureDetails)), day: store.day ?? "latest" };
    },

    async search_things(args: { query: string; limit?: number }) {
      const found = await searchThings(args.query, args.limit ?? 10);
      if ("tooShort" in found) throw new Error("Give at least two letters; a start such as 'ca' needs a third.");
      return {
        things: found.things.map((x) => ({
          layer: x.layer,
          layer_name: byId.get(x.layer)?.name,
          index: x.index,
          title: x.title,
        })),
        total: found.total,
        note: "The index covers the latest data. Pass layer and index to open_feature.",
      };
    },

    async open_feature(args: { layer: string; index: number }) {
      const id = known(args.layer);
      await store.show(id);
      const f = featuresOf(id).find((x) => Number(x.properties?.i) === args.index);
      if (!f) throw new Error(`Layer "${id}" has no feature ${args.index} on the map.`);
      const [pick] = pickFeatures([{ layer: id, features: [f] }], { limit: 1 });
      const stop = settled();
      deps.onFly();
      map.flyTo({ center: pick.at, zoom: Math.max(map.getZoom(), 6), speed: 1.2 });
      await stop;
      popups.open(pick.at, id, args.index);
      return featureDetails(pick);
    },

    start_tour() {
      deps.tour.start();
      return { started: true, note: "The tour now moves the map; the user can end it with Escape." };
    },
  };

  for (const spec of TOOLS) {
    const execute = async (input: unknown) => {
      let result: unknown;
      try {
        result = await run[spec.name]((input ?? {}) as Record<string, unknown>);
      } catch (e) {
        result = { error: (e as Error).message };
      }
      return found.mcpResults ? { content: [{ type: "text", text: JSON.stringify(result) }] } : result;
    };
    try {
      // The spec returns a promise; the early preview returned nothing.
      void Promise.resolve(found.context.registerTool({ ...spec, execute })).catch((e) =>
        console.warn(`WebMCP: ${spec.name} not registered`, e),
      );
    } catch (e) {
      console.warn(`WebMCP: ${spec.name} not registered`, e);
    }
  }
}

const round = (x: number) => Math.round(x * 10_000) / 10_000;
