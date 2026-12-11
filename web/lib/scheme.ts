/**
 * The colour scheme (docs/features/colour-scheme.md): light or dark, chosen by the visitor or taken from the system.
 * Pure, so the order of precedence can be tested; `web/scheme.ts` wires it to the page.
 */
export type Scheme = "light" | "dark";
/** What the visitor picked; "auto" follows the system. */
export type SchemeChoice = Scheme | "auto";

export const SCHEME_KEY = "githubs-eye:scheme";
const CHOICES: SchemeChoice[] = ["auto", "light", "dark"];

export function isChoice(v: unknown): v is SchemeChoice {
  return typeof v === "string" && (CHOICES as string[]).includes(v);
}

/**
 * The choice in force: `?scheme=` of an embed first, then what this visitor stored, else "auto". A query value that
 * names no scheme is ignored.
 */
export function choiceFrom(query: string | null, stored: string | null): SchemeChoice {
  if (query === "light" || query === "dark") return query;
  return isChoice(stored) ? stored : "auto";
}

/** The scheme drawn for a choice. */
export function resolveScheme(choice: SchemeChoice, systemPrefersDark: boolean): Scheme {
  if (choice === "auto") return systemPrefersDark ? "dark" : "light";
  return choice;
}

/** The toggle's order: auto → light → dark → auto. */
export function nextChoice(choice: SchemeChoice): SchemeChoice {
  return CHOICES[(CHOICES.indexOf(choice) + 1) % CHOICES.length];
}
