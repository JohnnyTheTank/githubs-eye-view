/**
 * The colour scheme toggle in the toolbar (docs/features/colour-scheme.md, ADR 0040). The inline script in index.html
 * has already set `data-scheme` before the first paint; this keeps it in step with the button and the system.
 */
import { icon } from "./icons.ts";
import { t } from "./lib/i18n.ts";
import { choiceFrom, nextChoice, resolveScheme, SCHEME_KEY, type Scheme, type SchemeChoice } from "./lib/scheme.ts";

const system = window.matchMedia("(prefers-color-scheme: light)");
const fromQuery = new URLSearchParams(location.search).get("scheme");

function stored(): string | null {
  try {
    return localStorage.getItem(SCHEME_KEY);
  } catch {
    return null;
  }
}

let choice: SchemeChoice = choiceFrom(fromQuery, stored());
const listeners: ((scheme: Scheme) => void)[] = [];

/** The scheme on screen now. */
export function currentScheme(): Scheme {
  return resolveScheme(choice, !system.matches);
}

/** The choice the visitor made, for the embed code; undefined while the page follows the system. */
export function chosenScheme(): Scheme | undefined {
  return choice === "auto" ? undefined : choice;
}

/** Calls `fn` with the new scheme whenever it changes. */
export function onScheme(fn: (scheme: Scheme) => void) {
  listeners.push(fn);
}

function apply() {
  const scheme = currentScheme();
  if (document.documentElement.dataset.scheme === scheme) return;
  document.documentElement.dataset.scheme = scheme;
  for (const fn of listeners) fn(scheme);
}

export function setupScheme(button: HTMLButtonElement) {
  function render() {
    button.innerHTML = icon(choice === "auto" ? "contrast" : choice === "light" ? "sun" : "moon");
    const label = t(choice === "auto" ? "scheme.auto" : choice === "light" ? "scheme.light" : "scheme.dark");
    button.setAttribute("aria-label", label);
    button.dataset.tip = label;
  }
  button.addEventListener("click", () => {
    choice = nextChoice(choice);
    try {
      if (choice === "auto") localStorage.removeItem(SCHEME_KEY);
      else localStorage.setItem(SCHEME_KEY, choice);
    } catch {
      // Storage blocked: the choice holds until the page is closed.
    }
    render();
    apply();
  });
  system.addEventListener("change", apply);
  render();
  apply();
  return { render };
}
