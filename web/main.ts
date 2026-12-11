import type { ExpressionSpecification, MapGeoJSONFeature } from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "./style.css";
import { CATEGORIES, FEATURED, type Manifest, type ManifestEntry } from "./config.ts";

const STORAGE_KEY = "githubs-eye:layers";
const BASEMAP = "https://tiles.openfreemap.org/styles/dark";

maplibregl.setWorkerUrl(workerUrl);

interface FC {
  type: "FeatureCollection";
  features: { type: "Feature"; geometry: unknown; properties: Record<string, any> | null }[];
}

// ---------- state ----------
let manifest: Manifest;
const byId = new Map<string, ManifestEntry>();
const enabled = new Set<string>();
const loaded = new Map<string, number>(); // id → feature count actually loaded
const loading = new Set<string>();
let spinning = true;

// ---------- map ----------
const map = new maplibregl.Map({
  container: "map",
  style: BASEMAP,
  center: [15, 25],
  zoom: 1.6,
  hash: "view",
  attributionControl: { compact: true },
  maxPitch: 70,
});
if (import.meta.env.DEV) (window as unknown as { map: maplibregl.Map }).map = map;
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
map.addControl(new maplibregl.GlobeControl(), "bottom-right");

function fitPadding() {
  const open = !document.getElementById("panel")?.classList.contains("hidden") && window.innerWidth >= 700;
  map.setPadding({ left: open ? 380 : 0, top: 0, right: 0, bottom: 0 });
}

map.on("style.load", () => {
  fitPadding();
  map.setProjection({ type: "globe" });
  map.setSky({
    "sky-color": "#06101f",
    "horizon-color": "#0d2a45",
    "fog-color": "#06101f",
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
  });
  dimBasemap();
});

/** Push the vector basemap further into the background so the data glows. */
function dimBasemap() {
  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type === "symbol") {
      const isPlace = /place|country|state|capital|city/.test(layer.id);
      if (!isPlace) map.setLayoutProperty(layer.id, "visibility", "none");
      else map.setPaintProperty(layer.id, "text-opacity", 0.55);
    }
  }
}

// ---------- slow rotation for idle demo mode ----------
let userBusy = false;
function spinStep() {
  if (!spinning || userBusy || map.getZoom() > 4) return;
  const c = map.getCenter();
  c.lng -= 3;
  map.easeTo({ center: c, duration: 1000, easing: (t: number) => t });
}
map.on("moveend", spinStep);
for (const ev of ["mousedown", "touchstart", "wheel", "dragstart"] as const) {
  map.on(ev, () => {
    userBusy = true;
  });
}
map.on("mouseup", () => {
  userBusy = false;
});
map.on("touchend", () => {
  userBusy = false;
});

const spinBtn = document.getElementById("spin") as HTMLButtonElement;
spinBtn.addEventListener("click", () => {
  spinning = !spinning;
  spinBtn.setAttribute("aria-pressed", String(spinning));
  if (spinning) {
    userBusy = false;
    spinStep();
  }
});

// ---------- layers ----------
function colorOf(s: ManifestEntry): string {
  return s.color ?? CATEGORIES[s.category].color;
}

function layerIds(id: string): string[] {
  return [`${id}::halo`, `${id}::core`, `${id}::heat`, `${id}::line`, `${id}::fill`, `${id}::outline`];
}

/** Adds a normalised `_v` (0..1) so marker sizes are comparable across sources. */
function normalise(fc: FC): FC {
  const vals = fc.features.map((f) => f.properties?.value).filter((v): v is number => typeof v === "number");
  if (vals.length === 0) {
    for (const f of fc.features) f.properties = { ...f.properties, _v: 0.35 };
    return fc;
  }
  const sorted = [...vals].sort((a, b) => a - b);
  // Robust range: ignore the extreme 2 % so one outlier does not flatten everything else.
  const lo = sorted[Math.floor(sorted.length * 0.02)];
  const hi = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.98))];
  for (const f of fc.features) {
    const v = f.properties?.value;
    const n = typeof v !== "number" ? 0.35 : hi === lo ? 0.5 : Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    f.properties = { ...f.properties, _v: n };
  }
  return fc;
}

async function addLayer(s: ManifestEntry) {
  if (map.getSource(s.id) || loading.has(s.id)) return;
  loading.add(s.id);
  renderList();
  try {
    const res = await fetch(`data/${s.id}.geojson`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const fc = normalise(await res.json());
    if (!enabled.has(s.id) || map.getSource(s.id)) return;
    map.addSource(s.id, { type: "geojson", data: fc as any });
    loaded.set(s.id, fc.features.length);
    const color = colorOf(s);
    const dense = fc.features.length > 1500;
    const manyLines = fc.features.length > 300;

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
          "heatmap-color": [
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
            "#ffffff",
          ],
          "heatmap-opacity": 0.85,
        },
      });
    }
    if (s.style === "fill") {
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
    // Only add a line layer when there are lines: with hundreds of layers every one counts.
    const hasLines = fc.features.some((f) => (f.geometry as { type: string }).type.endsWith("LineString"));
    if (hasLines)
      map.addLayer({
        id: `${s.id}::line`,
        type: "line",
        source: s.id,
        filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": color,
          // Route networks have hundreds of lines: draw them thin and faint so the points stay visible.
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            1,
            dense ? 0.5 : manyLines ? 0.6 : 1.2,
            8,
            manyLines ? 1.8 : 3,
          ],
          "line-opacity": manyLines ? 0.35 : 0.85,
        },
      });
    if (s.style !== "heat") {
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
          "circle-stroke-color": "#0b0f17",
          "circle-stroke-width": dense ? 0 : 0.6,
        },
      });
    }
  } catch (e) {
    console.warn(`could not load ${s.id}`, e);
    enabled.delete(s.id);
  } finally {
    loading.delete(s.id);
    renderList();
    renderStats();
  }
}

function removeLayer(id: string) {
  for (const l of layerIds(id)) if (map.getLayer(l)) map.removeLayer(l);
  if (map.getSource(id)) map.removeSource(id);
  loaded.delete(id);
}

function setEnabled(id: string, on: boolean) {
  const s = byId.get(id);
  if (!s) return;
  if (on) {
    enabled.add(id);
    void addLayer(s);
  } else {
    enabled.delete(id);
    removeLayer(id);
  }
  persist();
  renderList();
  renderStats();
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...enabled]));
}

function applyPreset(preset: string) {
  const ids =
    preset === "all"
      ? available().map((s) => s.id)
      : preset === "none"
        ? []
        : FEATURED.filter((id) => byId.get(id)?.count);
  for (const id of [...enabled]) if (!ids.includes(id)) setEnabled(id, false);
  for (const id of ids) if (!enabled.has(id)) setEnabled(id, true);
}

function available(): ManifestEntry[] {
  return manifest.sources.filter((s) => s.count > 0);
}

// ---------- popups ----------
const popup = new maplibregl.Popup({ closeButton: true, maxWidth: "340px", className: "eye-popup" });

function interactiveLayers(): string[] {
  return [...loaded.keys()].flatMap((id) =>
    [`${id}::core`, `${id}::line`, `${id}::fill`].filter((l) => map.getLayer(l)),
  );
}

function esc(v: unknown): string {
  return String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function ago(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const s = (Date.now() - t) / 1000;
  if (s < 0) return new Date(t).toLocaleString();
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 60) return `${Math.round(s / 86400)} days ago`;
  return new Date(t).toLocaleDateString();
}

function safeUrl(u: unknown): string | undefined {
  if (typeof u !== "string") return undefined;
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function popupHtml(f: MapGeoJSONFeature): string {
  const id = String(f.source);
  const s = byId.get(id);
  const p = f.properties as Record<string, unknown>;
  let extra: Record<string, unknown> = {};
  try {
    extra = typeof p.extra === "string" ? JSON.parse(p.extra) : ((p.extra as Record<string, unknown>) ?? {});
  } catch {
    // ignore
  }
  const rows = Object.entries(extra)
    .slice(0, 10)
    .map(([k, v]) => `<tr><th>${esc(k.replace(/_/g, " "))}</th><td>${esc(v)}</td></tr>`)
    .join("");
  const value =
    p.label != null
      ? esc(p.label)
      : p.value != null
        ? `${esc(p.value)}${s?.unit ? ` <small>${esc(s.unit)}</small>` : ""}`
        : "";
  const link = safeUrl(p.url);
  return `
    <div class="pop-src" style="--c:${s ? colorOf(s) : "#fff"}">${esc(s?.name ?? id)}</div>
    <h3>${esc(p.title ?? "")}</h3>
    ${value ? `<div class="pop-val">${value}</div>` : ""}
    ${p.time ? `<div class="pop-time">${esc(ago(String(p.time)))}</div>` : ""}
    ${rows ? `<table>${rows}</table>` : ""}
    <div class="pop-links">
      ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">Details ↗</a>` : ""}
      ${s ? `<a href="https://github.com/${esc(s.repo)}" target="_blank" rel="noopener">${esc(s.repo)} ↗</a>` : ""}
    </div>`;
}

map.on("click", (e: maplibregl.MapMouseEvent) => {
  const layers = interactiveLayers();
  if (layers.length === 0) return;
  const hits = map.queryRenderedFeatures(
    [
      [e.point.x - 4, e.point.y - 4],
      [e.point.x + 4, e.point.y + 4],
    ],
    { layers },
  );
  if (hits.length === 0) return;
  spinning = false;
  spinBtn.setAttribute("aria-pressed", "false");
  popup.setLngLat(e.lngLat).setHTML(popupHtml(hits[0])).addTo(map);
});

map.on("mousemove", (e: maplibregl.MapMouseEvent) => {
  const layers = interactiveLayers();
  const hit = layers.length > 0 && map.queryRenderedFeatures(e.point, { layers }).length > 0;
  map.getCanvas().style.cursor = hit ? "pointer" : "";
});

// ---------- sidebar ----------
const catEl = document.getElementById("categories")!;
const searchEl = document.getElementById("search") as HTMLInputElement;
const collapsed = new Set<string>();

function matches(s: ManifestEntry, q: string): boolean {
  if (!q) return true;
  const hay = `${s.name} ${s.description} ${s.repo} ${s.unit ?? ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

let renderQueued = false;
/** Coalesces redraws: switching on hundreds of layers must not rebuild the list hundreds of times. */
function renderList() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    drawList();
  });
}

function drawList() {
  if (!manifest) return;
  const q = searchEl.value.trim();
  const html: string[] = [];
  for (const [cat, meta] of Object.entries(CATEGORIES)) {
    const all = manifest.sources.filter((s) => s.category === cat);
    const items = all.filter((s) => matches(s, q));
    if (items.length === 0) continue;
    const on = items.filter((s) => enabled.has(s.id)).length;
    const isCollapsed = collapsed.has(cat) && !q;
    html.push(`
      <section class="cat" style="--c:${meta.color}">
        <button class="cat-head" data-cat="${cat}" aria-expanded="${!isCollapsed}">
          <span class="cat-icon">${meta.icon}</span>
          <span class="cat-name">${meta.label}</span>
          <span class="cat-count">${on}/${items.length}</span>
          <span class="cat-toggle" data-cat-all="${cat}" title="Toggle all in ${meta.label}">${on === items.length ? "hide all" : "show all"}</span>
        </button>
        <ul ${isCollapsed ? "hidden" : ""}>
          ${items
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((s) => itemHtml(s))
            .join("")}
        </ul>
      </section>`);
  }
  catEl.innerHTML = html.join("") || `<p class="empty">No layer matches “${esc(q)}”.</p>`;
}

function itemHtml(s: ManifestEntry): string {
  const on = enabled.has(s.id);
  const disabled = s.count === 0;
  const status = loading.has(s.id)
    ? `<span class="badge">loading</span>`
    : s.status === "error" && s.count > 0
      ? `<span class="badge warn" title="${esc(s.error ?? "")}">stale</span>`
      : s.count === 0
        ? `<span class="badge off" title="${esc(s.error ?? "no data in the last run")}">no data</span>`
        : "";
  return `
    <li class="item ${on ? "on" : ""} ${disabled ? "disabled" : ""}" style="--c:${colorOf(s)}">
      <label>
        <input type="checkbox" data-id="${s.id}" ${on ? "checked" : ""} ${disabled ? "disabled" : ""} />
        <span class="dot"></span>
        <span class="name">${esc(s.name)}</span>
        <span class="count">${s.count.toLocaleString()}</span>
        ${status}
      </label>
      <details>
        <summary aria-label="About this layer">i</summary>
        <p>${esc(s.description)}</p>
        <p class="small">
          <a href="https://github.com/${esc(s.repo)}" target="_blank" rel="noopener">${esc(s.repo)} ↗</a>
          ${s.unit ? ` · value: ${esc(s.unit)}` : ""}
          ${s.license ? ` · licence: ${esc(s.license)}` : ""}
          ${s.updatedAt ? ` · data from ${esc(ago(s.updatedAt))}` : ""}
        </p>
      </details>
    </li>`;
}

catEl.addEventListener("change", (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.id) setEnabled(t.dataset.id, t.checked);
});
catEl.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const all = t.closest<HTMLElement>("[data-cat-all]");
  if (all) {
    e.preventDefault();
    const cat = all.dataset.catAll!;
    const items = manifest.sources.filter(
      (s) => s.category === cat && s.count > 0 && matches(s, searchEl.value.trim()),
    );
    const turnOn = items.some((s) => !enabled.has(s.id));
    for (const s of items) if (enabled.has(s.id) !== turnOn) setEnabled(s.id, turnOn);
    return;
  }
  const head = t.closest<HTMLElement>("[data-cat]");
  if (head) {
    const cat = head.dataset.cat!;
    if (collapsed.has(cat)) collapsed.delete(cat);
    else collapsed.add(cat);
    renderList();
  }
});
searchEl.addEventListener("input", renderList);
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-preset]")) {
  b.addEventListener("click", () => applyPreset(b.dataset.preset!));
}

const panel = document.getElementById("panel")!;
document.getElementById("collapse")!.addEventListener("click", () => {
  panel.classList.add("hidden");
  fitPadding();
});
document.getElementById("expand")!.addEventListener("click", () => {
  panel.classList.remove("hidden");
  fitPadding();
});
if (window.innerWidth < 700) panel.classList.add("hidden");
window.addEventListener("resize", fitPadding);

function renderStats() {
  const pts = [...loaded.values()].reduce((a, b) => a + b, 0);
  document.getElementById("stats")!.textContent =
    `${enabled.size} of ${available().length} layers on · ${pts.toLocaleString()} things on the globe`;
}

// ---------- boot ----------
async function boot() {
  const res = await fetch("data/manifest.json", { cache: "no-cache" });
  manifest = await res.json();
  for (const s of manifest.sources) byId.set(s.id, s);

  const repos = new Set(manifest.sources.filter((s) => s.count > 0).map((s) => s.repo));
  document.getElementById("repo-count")!.textContent = String(repos.size);
  document.getElementById("updated")!.textContent =
    `${available().length} layers · last collected ${ago(manifest.generatedAt)}`;

  let saved: string[] | undefined;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") ?? undefined;
  } catch {
    saved = undefined;
  }
  const initial = (saved ?? FEATURED).filter((id) => byId.get(id)?.count);
  const start = () => {
    for (const id of initial) setEnabled(id, true);
    renderList();
    renderStats();
    spinStep();
  };
  if (map.isStyleLoaded()) start();
  else map.once("load", start);
  renderList();
}

void boot();
