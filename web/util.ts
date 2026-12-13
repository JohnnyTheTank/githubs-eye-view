export function esc(v: unknown): string {
  return String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function safeUrl(u: unknown): string | undefined {
  if (typeof u !== "string") return undefined;
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** The address of a picture to show on the page: https only, browsers block or rewrite plain http pictures there. */
export function safeImageUrl(u: unknown): string | undefined {
  const url = safeUrl(u);
  return url?.startsWith("https:") ? url : undefined;
}

/** Input types that take no text, so a page-wide shortcut still works while one is focused. */
const NOT_TEXT = ["button", "checkbox", "color", "file", "radio", "range", "reset", "submit"];

/** Whether a key event's target takes the key as text, so a page-wide shortcut must leave it alone. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as Partial<HTMLInputElement> | null;
  if (!el) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  return el.tagName === "INPUT" && !NOT_TEXT.includes(el.type ?? "");
}
