import { readdirSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import { THEMES } from "../collector/lib/themes.ts";
import { loadSources } from "../collector/run.ts";
import { en } from "../web/i18n/en.ts";
import {
  type Catalogue,
  fill,
  fmtAgo,
  fmtDay,
  LANGUAGES,
  type LayerTranslations,
  layerText,
  pickLang,
  setLang,
  t,
  themeName,
} from "../web/lib/i18n.ts";

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const translated = Object.keys(LANGUAGES).filter((l) => l !== "en");
const load = async (lang: string) => ((await import(`../web/i18n/${lang}.ts`)) as { default: Catalogue }).default;
const loadLayerFile = (lang: string): LayerTranslations =>
  JSON.parse(readFileSync(new URL(`../web/public/i18n/${lang}.json`, import.meta.url), "utf8"));

afterEach(() => setLang("en"));

describe("catalogues", () => {
  it("has a file for every language and a language for every file", () => {
    const files = readdirSync(new URL("../web/i18n/", import.meta.url)).map((f) => f.replace(/\.ts$/, ""));
    expect(files.sort()).toEqual(Object.keys(LANGUAGES).sort());
  });

  it.each(translated)("%s translates every text of the English one, with the same placeholders", async (lang) => {
    const { messages } = await load(lang);
    expect(Object.keys(messages).sort()).toEqual(Object.keys(en).sort());
    for (const [key, text] of Object.entries(en)) {
      const own = messages[key as keyof typeof en];
      expect(own.trim(), key).not.toBe("");
      expect(placeholders(own), key).toEqual(placeholders(text));
    }
  });

  it.each(translated)("%s names every theme and every merged layer", async (lang) => {
    const { themes, groups } = await load(lang);
    expect(Object.keys(themes).sort()).toEqual(Object.keys(THEMES).sort());
    expect(Object.keys(groups).sort()).toEqual(GROUPS.map((g) => g.id).sort());
    for (const [id, [name, description]] of Object.entries(groups)) {
      expect(name.trim(), id).not.toBe("");
      expect(description.trim(), id).not.toBe("");
    }
  });

  it.each(translated)("%s translates every standalone layer", async (lang) => {
    const grouped = new Set(GROUPS.flatMap((g) => g.members));
    const singles = (await loadSources()).filter((s) => !grouped.has(s.id)).map((s) => s.id);
    const layers = loadLayerFile(lang);
    expect(Object.keys(layers).sort()).toEqual(singles.sort());
    for (const [id, [name, description]] of Object.entries(layers)) {
      expect(name.trim(), id).not.toBe("");
      expect(description.trim(), id).not.toBe("");
    }
  });
});

describe("pickLang", () => {
  it("takes the query first, then the stored choice, then the browser", () => {
    expect(pickLang("ja", "de", ["fr"])).toBe("ja");
    expect(pickLang(null, "de", ["fr"])).toBe("de");
    expect(pickLang(null, null, ["fr-CA", "de"])).toBe("fr");
  });

  it("skips what it does not know and falls back to English", () => {
    expect(pickLang("xx", "yy", ["nl-NL", "pt-BR"])).toBe("pt");
    expect(pickLang(null, null, ["nl", "sv"])).toBe("en");
    expect(pickLang(null, null, [])).toBe("en");
  });
});

describe("t", () => {
  it("fills placeholders and leaves unknown ones alone", () => {
    expect(fill("{a} of {b}", { a: 1 })).toBe("1 of {b}");
    expect(t("panel.found", { count: 3 })).toBe("3 found");
  });

  it("uses the catalogue of the language in force", async () => {
    setLang("de", await load("de"), loadLayerFile("de"));
    expect(t("panel.found", { count: 3 })).toBe("3 gefunden");
    expect(themeName("wildlife", "Wildlife")).toBe("Tierwelt");
    expect(layerText({ id: "earthquakes", name: "Earthquakes", description: "x" }).name).toBe("Erdbeben");
    expect(layerText({ id: "antarctic-icebergs", name: "Antarctic icebergs", description: "x" }).name).not.toBe(
      "Antarctic icebergs",
    );
    // An unknown source falls back to the collector's English words.
    expect(layerText({ id: "some-source", name: "Some source", description: "Its words." })).toEqual({
      name: "Some source",
      description: "Its words.",
    });
  });
});

describe("formats", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");

  // The exact wording comes from the ICU data of the runtime, which changes between versions.
  it("says how long ago in the language in force", async () => {
    expect(fmtAgo("2026-12-11T11:55:00Z", now)).toMatch(/^5 min\.? ago$/);
    expect(fmtAgo("2026-12-11T09:00:00Z", now)).toMatch(/^3 hr\.? ago$/);
    expect(fmtAgo("2026-12-08T12:00:00Z", now)).toBe("3 days ago");
    setLang("de", await load("de"));
    expect(fmtAgo("2026-12-08T12:00:00Z", now)).toMatch(/^vor 3 Tag/);
    expect(fmtAgo("not a date", now)).toBe("not a date");
  });

  it("names a day", () => {
    expect(fmtDay("2026-12-03")).toBe("3 Dec");
  });
});
