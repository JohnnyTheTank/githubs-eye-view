/**
 * The language switcher in the toolbar and the translation of the page's own markup (docs/features/languages.md,
 * ADR 0041). English ships with the page; every other catalogue is a chunk of its own, loaded when it is needed.
 */
import type { MessageKey } from "./i18n/en.ts";
import {
  type Catalogue,
  currentLang,
  LANG_KEY,
  LANGUAGES,
  type Lang,
  type LayerTranslations,
  pickLang,
  setLang,
  t,
} from "./lib/i18n.ts";

const LOADERS: Record<Exclude<Lang, "en">, () => Promise<{ default: Catalogue }>> = {
  de: () => import("./i18n/de.ts"),
  fr: () => import("./i18n/fr.ts"),
  es: () => import("./i18n/es.ts"),
  it: () => import("./i18n/it.ts"),
  pt: () => import("./i18n/pt.ts"),
  ja: () => import("./i18n/ja.ts"),
  zh: () => import("./i18n/zh.ts"),
};

const fromQuery = new URLSearchParams(location.search).get("lang");
const listeners: (() => void)[] = [];
/** The language the visitor picked, for the embed code; undefined while the page follows the browser. */
let chosen: Lang | undefined;

function stored(): string | null {
  try {
    return localStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
}

export function chosenLang(): Lang | undefined {
  return chosen ?? (fromQuery === currentLang() ? currentLang() : undefined);
}

/** Calls `fn` after every change of language, once the new texts are in place. */
export function onLang(fn: () => void) {
  listeners.push(fn);
}

/** The parts of a `data-i18n-html` element that are markup (links, the repository count), kept across languages. */
const slots = new WeakMap<Element, Map<string, Element>>();

/** Fills `{slot}` placeholders with the element's own `data-slot` children, so their links and ids survive. */
function fillWithSlots(el: Element, text: string) {
  let own = slots.get(el);
  if (!own) {
    own = new Map([...el.querySelectorAll("[data-slot]")].map((s) => [(s as HTMLElement).dataset.slot!, s]));
    slots.set(el, own);
  }
  const parts = text.split(/\{(\w+)\}/);
  el.replaceChildren(...parts.map((part, i) => (i % 2 === 1 ? (own.get(part) ?? `{${part}}`) : part)));
}

/** Puts the current language's texts into every marked element under `root`. */
export function translate(root: ParentNode = document) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-i18n]")) el.textContent = t(el.dataset.i18n as MessageKey);
  for (const el of root.querySelectorAll<HTMLElement>("[data-i18n-html]")) {
    fillWithSlots(el, t(el.dataset.i18nHtml as MessageKey));
  }
  for (const el of root.querySelectorAll<HTMLElement>("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr!.split(",")) {
      const [attr, key] = pair.split("=");
      el.setAttribute(attr.trim(), t(key.trim() as MessageKey));
    }
  }
}

const layerCache = new Map<Exclude<Lang, "en">, LayerTranslations>();

async function loadLayers(lang: Exclude<Lang, "en">): Promise<LayerTranslations | undefined> {
  const cached = layerCache.get(lang);
  if (cached) return cached;
  try {
    const res = await fetch(`./i18n/${lang}.json`);
    if (!res.ok) return undefined;
    const data = (await res.json()) as LayerTranslations;
    layerCache.set(lang, data);
    return data;
  } catch {
    return undefined;
  }
}

async function load(lang: Lang) {
  if (lang === "en") {
    setLang("en");
  } else {
    const [mod, layers] = await Promise.all([LOADERS[lang](), loadLayers(lang)]);
    setLang(lang, mod.default, layers);
  }
  document.documentElement.lang = lang;
  translate();
}

/** Loads the language to start with; call before anything renders text. A failed download leaves English. */
export async function startLanguage() {
  const lang = pickLang(fromQuery, stored(), navigator.languages ?? [navigator.language]);
  try {
    await load(lang);
  } catch (e) {
    console.error(e);
    await load("en");
  }
}

/** The toolbar's language button and its list. */
export function setupLanguage(button: HTMLButtonElement, list: HTMLElement) {
  const code = button.querySelector(".lang-code")!;
  const langs = Object.keys(LANGUAGES) as Lang[];
  let active = 0;

  function render() {
    code.textContent = currentLang().toUpperCase();
    // The name holds the visible text, so a voice-control user can say it (WCAG 2.5.3).
    button.setAttribute("aria-label", `${t("lang.label")}: ${code.textContent}`);
    list.innerHTML = langs
      .map(
        (l, i) =>
          `<div id="lang-${l}" role="option" lang="${l}" data-lang="${l}" aria-selected="${l === currentLang()}"${i === active ? ' class="active"' : ""}>${LANGUAGES[l]}<span class="lang-key">${l.toUpperCase()}</span></div>`,
      )
      .join("");
    list.setAttribute("aria-activedescendant", `lang-${langs[active]}`);
  }

  function open(show: boolean) {
    list.hidden = !show;
    button.setAttribute("aria-expanded", String(show));
    if (!show) return;
    active = langs.indexOf(currentLang());
    render();
    list.focus({ preventScroll: true });
  }

  async function pick(lang: Lang) {
    open(false);
    button.focus({ preventScroll: true });
    if (lang === currentLang()) return;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Storage blocked: the language holds until the page is closed.
    }
    try {
      await load(lang);
    } catch (e) {
      // Offline, or a deploy replaced the chunk: stay with what is on screen.
      console.error(e);
      return;
    }
    chosen = lang;
    render();
    for (const fn of listeners) fn();
  }

  button.addEventListener("click", () => open(button.getAttribute("aria-expanded") !== "true"));
  list.addEventListener("click", (e) => {
    const lang = (e.target as HTMLElement).closest<HTMLElement>("[data-lang]")?.dataset.lang;
    if (lang) void pick(lang as Lang);
  });
  list.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      active = (active + (e.key === "ArrowDown" ? 1 : -1) + langs.length) % langs.length;
      render();
    } else if (e.key === "Home" || e.key === "End") {
      active = e.key === "Home" ? 0 : langs.length - 1;
      render();
    } else if (e.key === "Enter" || e.key === " ") void pick(langs[active]);
    else if (e.key === "Escape" || e.key === "Tab") {
      open(false);
      if (e.key === "Tab") return;
      button.focus({ preventScroll: true });
    } else return;
    e.preventDefault();
    // Keeps Escape from also ending the tour or closing a popup.
    e.stopPropagation();
  });
  list.addEventListener("focusout", (e) => {
    if (!list.contains(e.relatedTarget as Node) && e.relatedTarget !== button) open(false);
  });
  render();
}
