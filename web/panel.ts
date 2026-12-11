/**
 * The sidebar: what is on the map, themes to switch to, and a search over all layers.
 * Rows are created once and then updated in place, so open descriptions and scroll position survive.
 */
import { THEMES, type Theme } from "../collector/lib/themes.ts";
import { isOutdated, STALE_DAYS } from "./config.ts";
import { icon } from "./icons.ts";
import { colorOf, type LayerStore } from "./layers.ts";
import type { LayerEntry } from "./lib/catalogue.ts";
import { fmtAgo, fmtNumber, layerText, t, themeName } from "./lib/i18n.ts";
import { esc } from "./util.ts";

/** With more layers on than this, the "on the map" list shows a summary instead of one chip per layer. */
const CHIP_LIMIT = 40;
/** The chip list grows into the panel's free height; when the panel is short it keeps at least this much (4 rows). */
const CHIPS_MIN_HEIGHT = 108;

/** A layer's theme name in the current language. */
const themeOf = (theme: Theme) => themeName(theme, THEMES[theme]?.label ?? "");

/** Whether every word of `q` is in the layer's texts: in English, and in the current language where it has them. */
export function matches(s: LayerEntry, q: string, local = layerText(s), theme = themeOf(s.theme)): boolean {
  const sources = s.sources.map((x) => `${x.name} ${x.repo} ${x.unit ?? ""}`).join(" ");
  const english = `${s.name} ${s.description} ${THEMES[s.theme]?.label ?? ""}`;
  const hay = `${english} ${local.name} ${local.description} ${theme} ${sources}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

/**
 * Replaces the content of `el`, and keeps the keyboard focus on the button that does the same thing afterwards. When
 * that button is gone (its chip was removed), focus goes to the next chip's button of the same kind, else to `el`.
 */
function replaceKeepingFocus(el: HTMLElement, html: string) {
  const focused = el.contains(document.activeElement) ? (document.activeElement as HTMLElement) : undefined;
  const kind = focused?.dataset.off !== undefined ? "off" : focused?.dataset.zoom !== undefined ? "zoom" : undefined;
  const all = kind ? [...el.querySelectorAll<HTMLElement>(`[data-${kind}]`)] : [];
  const at = focused ? all.indexOf(focused) : -1;
  el.innerHTML = html;
  if (!focused) return;
  const same = kind ? [...el.querySelectorAll<HTMLElement>(`[data-${kind}]`)] : [];
  const target = same.find((b) => b.dataset[kind!] === focused.dataset[kind!]) ?? same[Math.min(at, same.length - 1)];
  if (target) target.focus({ preventScroll: true });
  else {
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
}

export function setupPanel(
  sources: LayerEntry[],
  store: LayerStore,
  actions: { zoomTo(id: string): void; showEverywhere(): void },
) {
  const browse = document.getElementById("browse")!;
  const activeEl = document.getElementById("active")!;
  const searchEl = document.getElementById("search") as HTMLInputElement;
  const resultsEl = document.getElementById("results")!;
  const expandCount = document.getElementById("expand-count")!;
  /** The layers in alphabetical order of their names in the current language, and per theme. */
  let byName: LayerEntry[] = [];
  const inTheme = new Map<Theme, LayerEntry[]>();
  function sortLayers() {
    byName = [...sources].sort((a, b) => layerText(a).name.localeCompare(layerText(b).name));
    inTheme.clear();
    for (const s of byName) inTheme.set(s.theme, [...(inTheme.get(s.theme) ?? []), s]);
  }
  sortLayers();

  function row(s: LayerEntry): string {
    const empty = s.count === 0;
    const name = esc(layerText(s).name);
    return `
      <li class="item ${empty ? "disabled" : ""}" data-row="${s.id}" style="--c:${colorOf(s)}">
        <label>
          <input type="checkbox" data-id="${s.id}" ${empty ? "disabled" : ""} />
          <span class="dot"></span>
          <span class="name">${name}</span>
          ${s.sources.length > 1 ? `<span class="parts" title="${esc(t("panel.merged", { count: s.sources.length }))}">${s.sources.length}×</span>` : ""}
          <span class="badge" hidden></span>
          ${s.fresh ? `<span class="fresh" title="${esc(t("panel.freshTip"))}">+${fmtNumber(s.fresh)}</span>` : ""}
          <span class="count" data-count>${fmtNumber(s.count)}</span>
        </label>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-zoom="${s.id}" title="${esc(t("panel.zoomTip"))}" aria-label="${esc(t("panel.zoomTo", { name: layerText(s).name }))}" ${empty ? "disabled" : ""}>${icon("frame")}</button>
        <button type="button" class="btn btn-ghost btn-icon btn-sm" data-about="${s.id}" title="${esc(t("panel.aboutTip"))}" aria-label="${esc(t("panel.about", { name: layerText(s).name }))}" aria-expanded="false">${icon("info")}</button>
      </li>`;
  }

  function about(s: LayerEntry): string {
    const items = s.sources
      .map((x) => {
        const facts = [
          x.unit && t("panel.value", { unit: x.unit }),
          x.license && t("panel.licence", { licence: x.license }),
          x.upstreamAt
            ? t("panel.upstreamChanged", { ago: fmtAgo(x.upstreamAt) })
            : x.updatedAt && t("panel.dataFrom", { ago: fmtAgo(x.updatedAt) }),
          x.status === "error" && t("panel.updateFailed"),
          x.status === "held" && t("panel.updateHeld"),
        ].filter((f): f is string => !!f);
        return `<p class="small">
          ${s.sources.length > 1 ? `${esc(x.name)}: ` : ""}
          <a href="https://github.com/${esc(x.repo)}" target="_blank" rel="noopener">${esc(x.repo)} ↗</a>
          ${facts.map((f) => ` · ${esc(f)}`).join("")}
        </p>`;
      })
      .join("");
    // The static page exists for every layer with data, once built (ADR 0047); not on the development server.
    const page =
      s.count > 0
        ? `<p class="small"><a href="layer/${esc(s.id)}/" target="_blank" rel="noopener">${esc(t("panel.layerPage"))} ↗</a></p>`
        : "";
    return `<div class="about"><p>${esc(layerText(s).description)}</p><div class="legend" data-legend="${s.id}"></div>${items}${page}</div>`;
  }

  /** What small and large stand for; only for a layer that is on the map and varies in size. */
  function legend(s: LayerEntry): string {
    const drawn = store.loaded.get(s.id);
    if (!drawn?.shape) return "";
    const fmt = (n: number) => esc(fmtNumber(n, { maximumFractionDigits: 2 }));
    const spans = s.sources.flatMap((x, i) => {
      const r = drawn.ranges?.[i];
      if (!r) return [];
      const lo = `${r.below ? "≤ " : ""}${fmt(r.lo)}`;
      const hi = `${r.above ? "≥ " : ""}${fmt(r.hi)}${x.unit ? ` ${esc(x.unit)}` : ""}`;
      return [{ name: x.name, lo, hi }];
    });
    if (spans.length === 0) return "";
    const key = (lo: string, hi: string) =>
      `<p class="small key ${drawn.shape}"><i class="lo"></i><span>${lo}</span><i class="hi"></i><span>${hi}</span></p>`;
    if (s.sources.length === 1) return key(spans[0].lo, spans[0].hi);
    // Every dataset of a merged layer is scaled on its own, so each has its own span.
    return `${key(esc(t("panel.lower")), esc(t("panel.higher")))}<ul class="spans">${spans
      .map((x) => `<li>${esc(x.name)}: ${x.lo} – ${x.hi}</li>`)
      .join("")}</ul>`;
  }

  /** The theme list; open themes stay open and are filled again with rows in the current language. */
  function renderThemes() {
    const open = new Set(
      [...browse.querySelectorAll<HTMLElement>("[data-open][aria-expanded=true]")].map((b) => b.dataset.open),
    );
    browse.innerHTML = (Object.keys(THEMES) as Theme[])
      .filter((theme) => inTheme.has(theme))
      .map(
        (theme) => `
      <section class="theme" data-theme="${theme}">
        <div class="theme-head">
          <button type="button" class="theme-open" data-open="${theme}" aria-expanded="${open.has(theme)}">
            <span class="theme-icon">${THEMES[theme].icon}</span>
            <span class="theme-name">${esc(themeOf(theme))}</span>
            <span class="theme-count"></span>
          </button>
          <button type="button" class="btn btn-sm theme-show" data-only="${theme}" title="${esc(t("panel.showOnlyTip"))}" aria-label="${esc(t("panel.showOnly", { name: themeOf(theme) }))}">${esc(t("panel.show"))}</button>
        </div>
        <ul ${open.has(theme) ? "" : "hidden"}>${open.has(theme) ? inTheme.get(theme)!.map(row).join("") : ""}</ul>
      </section>`,
      )
      .join("");
  }
  renderThemes();

  let activeHtml = "";

  /**
   * The chips grow into the panel's free height (style.css) but keep a floor when the theme list needs the room; on
   * phones they stand in one row, and the floor is that row. Measured from the content, as the box itself may be
   * squeezed right now.
   */
  function fitChips() {
    activeEl.style.minHeight = "";
    const chipList = activeEl.querySelector<HTMLElement>(".active-chips");
    if (chipList) chipList.style.minHeight = "";
    const floor = chipList ? Math.min(chipList.scrollHeight, CHIPS_MIN_HEIGHT) : 0;
    if (chipList) chipList.style.minHeight = `${floor}px`;
    const borders = activeEl.offsetHeight - activeEl.clientHeight;
    activeEl.style.minHeight = `${activeEl.scrollHeight + borders - (chipList?.clientHeight ?? 0) + floor}px`;
  }
  // Turning a phone or resizing the window across the phone layout changes the chips' rows, not their HTML.
  window.matchMedia("(max-width: 700px)").addEventListener("change", fitChips);

  function update() {
    for (const li of document.querySelectorAll<HTMLElement>("[data-row]")) {
      const id = li.dataset.row!;
      const on = store.enabled.has(id);
      // The colour follows the colour scheme.
      li.style.setProperty("--c", colorOf(store.byId.get(id)!));
      li.classList.toggle("on", on);
      li.querySelector("input")!.checked = on;
      const badge = li.querySelector<HTMLElement>(".badge")!;
      const s = store.byId.get(id)!;
      const stale = s.sources.every(
        (x) => x.status === "error" || x.status === "held" || isOutdated(x.upstreamAt, Date.now()),
      );
      const kind = store.loading.has(id) ? "loading" : s.count === 0 ? "empty" : stale ? "stale" : "";
      badge.textContent =
        kind === "loading"
          ? t("panel.badgeLoading")
          : kind === "empty"
            ? t("panel.badgeEmpty")
            : kind === "stale"
              ? t("panel.badgeStale")
              : "";
      badge.title = kind === "stale" ? t("panel.staleTip", { days: STALE_DAYS }) : "";
      badge.hidden = kind === "";
      // On a past day, and while filtered, the count is what the map shows, once the layer has loaded it.
      const drawn = store.day || store.onlyNew || store.area ? store.loaded.get(id) : undefined;
      li.querySelector("[data-count]")!.textContent = fmtNumber(
        drawn?.day === store.day && drawn ? drawn.count : s.count,
      );
    }
    for (const section of browse.querySelectorAll<HTMLElement>(".theme")) {
      const list = inTheme.get(section.dataset.theme as Theme)!;
      const on = list.filter((s) => store.enabled.has(s.id)).length;
      section.querySelector(".theme-count")!.textContent = on
        ? `${fmtNumber(on)}/${fmtNumber(list.length)}`
        : fmtNumber(list.length);
      section.classList.toggle("on", on > 0);
      // With the whole theme on the map, "Show" would change nothing: the button takes the theme off instead.
      const all = on === list.length;
      const button = section.querySelector<HTMLElement>(".theme-show")!;
      const label = themeOf(section.dataset.theme as Theme);
      const text = t(all ? "panel.hideTheme" : "panel.show");
      if (button.textContent !== text) {
        button.textContent = text;
        button.title = t(all ? "panel.hideThemeTip" : "panel.showOnlyTip");
        button.setAttribute("aria-label", t(all ? "panel.hideOnly" : "panel.showOnly", { name: label }));
      }
    }

    for (const el of document.querySelectorAll<HTMLElement>("[data-legend]")) {
      el.innerHTML = legend(store.byId.get(el.dataset.legend!)!);
    }

    const on = byName.filter((s) => store.enabled.has(s.id));
    const things = [...store.loaded.values()].reduce((a, b) => a + b.count, 0);
    const chips =
      on.length > CHIP_LIMIT
        ? ""
        : on
            .map((s) => {
              const name = layerText(s).name;
              return `<span class="active-chip" style="--c:${colorOf(s)}">
                <button type="button" data-zoom="${s.id}" title="${esc(t("panel.zoomTo", { name }))}">${esc(name)}</button>
                <button type="button" data-off="${s.id}" aria-label="${esc(t("panel.remove", { name }))}">×</button>
              </span>`;
            })
            .join("");
    const strong = (n: number) => `<strong>${fmtNumber(n)}</strong>`;
    const head = on.length
      ? `<span>${fillHtml(t("panel.onMap"), { on: strong(on.length), total: fmtNumber(sources.length), things: strong(things) })}</span>
         <button type="button" class="btn btn-ghost btn-sm" data-clear title="${esc(t("panel.clearTip"))}">${icon("x")}${esc(t("panel.clear"))}</button>`
      : `<span>${esc(t("panel.empty"))}</span>`;
    const showAll = esc(t("panel.showAll"));
    const note = store.onlyNew
      ? `<p class="new-note">${esc(t("panel.onlyNew"))} <button type="button" data-everything>${showAll}</button></p>`
      : store.area
        ? `<p class="new-note">${esc(t("panel.onlyHere"))} <button type="button" data-everywhere>${showAll}</button></p>`
        : "";
    const html = `<div class="active-head">${head}</div>${note}${chips ? `<div class="active-chips">${chips}</div>` : ""}`;
    // Rebuilt only when it changed: this runs every frame while layers load or the days play.
    if (html !== activeHtml) {
      replaceKeepingFocus(activeEl, html);
      fitChips();
    }
    activeHtml = html;
    // the "Layers" button of the closed panel shows the same count
    expandCount.textContent = `${fmtNumber(on.length)} / ${fmtNumber(sources.length)}`;

    const bar = document.getElementById("progress")!;
    const { total, done } = store.progress;
    bar.hidden = total === 0;
    bar.style.setProperty("--p", `${total ? Math.max(8, (done / total) * 100) : 0}%`);
  }

  function search() {
    const q = searchEl.value.trim();
    browse.hidden = q !== "";
    resultsEl.hidden = q === "";
    if (!q) {
      resultsEl.innerHTML = "";
      return;
    }
    const found = byName.filter((s) => matches(s, q));
    const withData = found.filter((s) => s.count > 0).map((s) => s.id);
    // Without any layer that has data, "Show all" would only switch everything off.
    const showAll = withData.length
      ? `<button type="button" class="btn btn-sm theme-show" data-only-found="${withData.join(",")}">${esc(t("panel.showAll"))}</button>`
      : "";
    resultsEl.innerHTML = found.length
      ? `<div class="results-head"><span>${esc(t("panel.found", { count: fmtNumber(found.length) }))}</span>${showAll}</div>
         <ul>${found.map(row).join("")}</ul>`
      : `<p class="empty">${esc(t("panel.noMatch", { q }))}</p>`;
    update();
  }

  const panel = document.getElementById("panel")!;
  panel.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.id) store.set([t.dataset.id], t.checked);
  });
  panel.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>("button");
    if (!t) return;
    const d = t.dataset;
    if (d.open) {
      const ul = t.closest(".theme")!.querySelector("ul")!;
      if (!ul.firstElementChild)
        ul.innerHTML = inTheme
          .get(d.open as Theme)!
          .map(row)
          .join("");
      ul.hidden = !ul.hidden;
      t.setAttribute("aria-expanded", String(!ul.hidden));
      update();
    } else if (d.only) {
      const ids = inTheme.get(d.only as Theme)!.map((s) => s.id);
      if (ids.every((id) => store.enabled.has(id))) store.set(ids, false);
      else store.only(ids);
    } else if (d.onlyFound !== undefined) {
      store.only(d.onlyFound.split(",").filter(Boolean));
    } else if (d.everything !== undefined) {
      store.setOnlyNew(false);
    } else if (d.everywhere !== undefined) {
      actions.showEverywhere();
    } else if (d.clear !== undefined) {
      store.only([]);
    } else if (d.off) {
      store.set([d.off], false);
    } else if (d.zoom) {
      actions.zoomTo(d.zoom);
    } else if (d.about) {
      const li = t.closest("li")!;
      const open = li.querySelector(".about");
      if (open) open.remove();
      else {
        li.insertAdjacentHTML("beforeend", about(store.byId.get(d.about)!));
        update();
      }
      t.setAttribute("aria-expanded", String(!open));
    }
  });
  searchEl.addEventListener("input", search);
  store.onChange(update);
  update();

  return {
    /** Renders everything again in the language now in force. */
    retranslate() {
      sortLayers();
      renderThemes();
      activeHtml = "";
      // Open descriptions are closed: they were written in the language before.
      search();
      update();
    },
  };
}

/** Like `fill`, for HTML: the text around the placeholders is escaped, the values (already HTML) are not. */
function fillHtml(text: string, html: Record<string, string>): string {
  return text
    .split(/\{(\w+)\}/)
    .map((part, i) => (i % 2 === 1 ? (html[part] ?? esc(`{${part}}`)) : esc(part)))
    .join("");
}
