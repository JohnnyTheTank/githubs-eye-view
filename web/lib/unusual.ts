/**
 * The "Unusual today" list as the browser uses it (docs/features/unusual-today.md): the build's `data/unusual.json`,
 * cut down to layers this site has. No DOM, so it can be tested.
 */
import type { Unusual, UnusualFile } from "../../collector/lib/unusual.ts";
import type { MessageKey } from "../i18n/en.ts";
import type { LayerEntry } from "./catalogue.ts";

export type { Unusual, UnusualFile };

/** What the file says, or nothing: a missing, broken or empty file hides the section. */
export function readUnusual(json: unknown, layers: LayerEntry[]): { days: number; items: Unusual[] } | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  const { days, items } = json as Partial<UnusualFile>;
  if (typeof days !== "number" || !Array.isArray(items)) return undefined;
  const known = new Map(layers.filter((l) => l.count > 0).map((l) => [l.id, l]));
  const valid = items.filter(
    (i): i is Unusual =>
      typeof i?.layer === "string" &&
      known.has(i.layer) &&
      (i.metric === "count" || i.metric === "value") &&
      [i.today, i.typical, i.factor].every((n) => typeof n === "number" && Number.isFinite(n)) &&
      i.factor > 0,
  );
  return valid.length > 0 ? { days, items: valid } : undefined;
}

/** The text that says what is unusual about an item. */
export function effectKey(item: Unusual): MessageKey {
  const more = item.factor >= 1;
  if (item.metric === "count") return more ? "unusual.countUp" : "unusual.countDown";
  return more ? "unusual.valueUp" : "unusual.valueDown";
}
