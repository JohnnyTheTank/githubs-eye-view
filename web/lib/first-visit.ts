/** Whether the guided tour starts by itself (ADR 0031). */

export const TOUR_SEEN_KEY = "githubs-eye:tour:v1";

/**
 * Only for someone who is new here and came without a particular view in mind: no link to a view, no embed, and
 * nothing remembered under `keys`. When the browser blocks its storage it never starts, as it would on every visit.
 */
export function greetsWithTour(
  { link, embed }: { link: boolean; embed: boolean },
  read: (key: string) => string | null,
  keys: string[],
): boolean {
  if (link || embed) return false;
  try {
    return keys.every((key) => read(key) === null);
  } catch {
    return false;
  }
}
