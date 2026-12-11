/**
 * The width of the layer panel on wide screens (docs/features/layer-panel.md, ADR 0042). Pure, so the limits can be
 * tested; `web/panel-resize.ts` wires them to the handle. The inline script in `index.html` mirrors the key and the
 * fixed limits.
 */
export const PANEL_WIDTH_KEY = "githubs-eye:panel-width";
/** The width before the visitor drags it, in CSS pixels. */
export const PANEL_DEFAULT = 360;
/** Narrower and the theme names wrap onto three lines and the action buttons crowd. */
export const PANEL_MIN = 320;
/** Wider gives no room the layer names need and only takes it from the globe. */
export const PANEL_MAX = 600;
/** What the panel always leaves to the map: the toolbar top right (about 470 px) with a gap, and the map controls. */
export const MAP_KEEPS = 500;

/** The widest the panel may be in a window this wide; never below the default, which every window gets. */
export function maxPanelWidth(windowWidth: number): number {
  return Math.max(PANEL_DEFAULT, Math.min(PANEL_MAX, windowWidth - MAP_KEEPS));
}

/** A wanted width within the limits for this window, in whole pixels. */
export function clampPanelWidth(width: number, windowWidth: number): number {
  return Math.round(Math.min(maxPanelWidth(windowWidth), Math.max(PANEL_MIN, width)));
}

/** The stored width, or undefined when nothing usable is stored. */
export function storedPanelWidth(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const width = Number(raw);
  return Number.isFinite(width) && width > 0 ? width : undefined;
}
