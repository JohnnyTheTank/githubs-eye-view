/**
 * The UI languages (docs/features/languages.md, ADR 0041): the language in force, `t()` and the formats of numbers,
 * dates and times. No DOM: `web/language.ts` loads catalogues and applies them to the page.
 */
import type { Theme } from "../../collector/lib/themes.ts";
import { en, type MessageKey } from "../i18n/en.ts";

export const LANGUAGES = {
  en: "English",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  it: "Italiano",
  pt: "Português",
  ja: "日本語",
  zh: "中文",
} as const;

export type Lang = keyof typeof LANGUAGES;
/** The locale numbers and dates are written in: the project writes British English, and Brazil has most speakers of Portuguese. */
const LOCALES: Record<Lang, string> = {
  en: "en-GB",
  de: "de",
  fr: "fr",
  es: "es",
  it: "it",
  pt: "pt-BR",
  ja: "ja",
  zh: "zh-CN",
};
export const LANG_KEY = "githubs-eye:lang";

export type LayerTranslations = Record<string, readonly [name: string, description: string]>;

/** A translation of the English catalogue, plus the theme and group names the collector holds in English. */
export interface Catalogue {
  messages: Record<MessageKey, string>;
  themes: Record<Theme, string>;
  /** Group id → [name, description] (collector/lib/groups.ts). */
  groups: LayerTranslations;
}

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && Object.hasOwn(LANGUAGES, v);
}

/**
 * The language to show: `?lang=` of an embed first, then the visitor's choice, then the first of the browser's
 * languages we have ("de-AT" counts as "de"), else English.
 */
export function pickLang(query: string | null, stored: string | null, browser: readonly string[]): Lang {
  if (isLang(query)) return query;
  if (isLang(stored)) return stored;
  for (const tag of browser) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLang(base)) return base;
  }
  return "en";
}

let lang: Lang = "en";
let catalogue: Catalogue | undefined;
let layerCatalogue: LayerTranslations | undefined;

/** Switches to `next`; a catalogue is needed for every language but English. */
export function setLang(next: Lang, translated?: Catalogue, layers?: LayerTranslations) {
  lang = next;
  catalogue = next === "en" ? undefined : translated;
  layerCatalogue = next === "en" ? undefined : layers;
}

export function currentLang(): Lang {
  return lang;
}

/** Replaces `{name}` with `params.name`; a placeholder without a value stays as it is. */
export function fill(text: string, params: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)\}/g, (all, name: string) => (name in params ? String(params[name]) : all));
}

/** The text for `key` in the current language, English where the catalogue lacks it. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  return fill(catalogue?.messages[key] ?? en[key], params);
}

/** A theme's name in the current language. */
export function themeName(id: Theme, english: string): string {
  return catalogue?.themes[id] ?? english;
}

/** A layer's name and description in the current language, falling back to the collector's English text. */
export function layerText(layer: { id: string; name: string; description: string }): {
  name: string;
  description: string;
} {
  const own = catalogue?.groups[layer.id] ?? layerCatalogue?.[layer.id];
  return own ? { name: own[0], description: own[1] } : { name: layer.name, description: layer.description };
}

export function fmtNumber(n: number, options?: Intl.NumberFormatOptions): string {
  return n.toLocaleString(LOCALES[lang], options);
}

/** "3 Dec" for 2026-12-03, in the current language. */
export function fmtDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(LOCALES[lang], {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** "5 min ago", "3 h ago", "12 days ago", then the date; a time in the future shows as a date and time. */
export function fmtAgo(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return iso;
  const s = (now - at) / 1000;
  if (s < 0) return new Date(at).toLocaleString(LOCALES[lang]);
  const rtf = new Intl.RelativeTimeFormat(LOCALES[lang], { numeric: "always", style: "short" });
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  if (s < 86400 * 60) return rtf.format(-Math.round(s / 86400), "day");
  return new Date(at).toLocaleDateString(LOCALES[lang]);
}
