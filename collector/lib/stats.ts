/**
 * The project's headline numbers, derived from the source definitions, so that the README never has to
 * be updated by hand. See `npm run docs:sources`.
 */
import { FEATURED } from "../../web/config.ts";
import type { SourceDef } from "./define.ts";
import type { Group } from "./groups.ts";
import { THEMES, type Theme } from "./themes.ts";

export interface ThemeStats {
  theme: Theme;
  layers: number;
  /** Names of two layers: highlights first, then the largest merged layers. */
  examples: string[];
}

export interface Stats {
  datasets: number;
  repos: number;
  /** After merging grouped sources (ADR 0017). */
  layers: number;
  themes: ThemeStats[];
}

export function projectStats(sources: SourceDef[], groups: Group[]): Stats {
  const ids = new Set(sources.map((s) => s.id));
  const grouped = new Set(groups.flatMap((g) => g.members));
  const layers = [
    ...sources.filter((s) => !grouped.has(s.id)).map((s) => ({ id: s.id, name: s.name, theme: s.theme, size: 1 })),
    ...groups
      .map((g) => ({ id: g.id, name: g.name, theme: g.theme, size: g.members.filter((m) => ids.has(m)).length }))
      .filter((g) => g.size > 0),
  ];
  const rank = (id: string) => (FEATURED.includes(id) ? FEATURED.indexOf(id) : FEATURED.length);
  const themes = (Object.keys(THEMES) as Theme[]).map((theme) => {
    const own = layers
      .filter((l) => l.theme === theme)
      .sort((a, b) => rank(a.id) - rank(b.id) || b.size - a.size || a.name.localeCompare(b.name));
    return { theme, layers: own.length, examples: own.slice(0, 2).map((l) => l.name) };
  });
  return {
    datasets: sources.length,
    repos: new Set(sources.map((s) => s.repo)).size,
    layers: layers.length,
    themes: themes.filter((t) => t.layers > 0),
  };
}

/** "480+" for 484: a number that stays true while sources come and go. */
export function roundDown(n: number): string {
  return `${Math.floor(n / 10) * 10}+`;
}

/** Replaces what stands between `<!-- name:start -->` and `<!-- name:end -->`. */
export function fillBlock(text: string, name: string, content: string): string {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from < 0 || to < from) throw new Error(`markers for "${name}" are missing`);
  return `${text.slice(0, from + start.length)}\n${content}\n${text.slice(to)}`;
}

export function renderReadme(readme: string, stats: Stats): string {
  const badge = (label: string, value: number) =>
    `![${value} ${label}](https://img.shields.io/badge/${label}-${value}-39d0ff)`;
  // The workflow badge is in the same block as the numbers: a marker between them would break the row on GitHub.
  const workflow = "https://github.com/JohnnyTheTank/githubs-eye-view/actions/workflows/collect.yml";
  const numbers = [
    `[![Collect and deploy](${workflow}/badge.svg)](${workflow})`,
    `${badge("layers", stats.layers)}`,
    `${badge("datasets", stats.datasets)}`,
    `${badge("repositories", stats.repos)}`,
  ].join("\n");
  const themes = [
    "| Theme | Layers | For example |",
    "|---|---:|---|",
    ...stats.themes.map((t) => {
      const { icon, label } = THEMES[t.theme];
      return `| ${icon} ${label} | ${t.layers} | ${t.examples.join(", ")} |`;
    }),
  ].join("\n");
  return fillBlock(fillBlock(readme, "stats", numbers), "themes", themes);
}
