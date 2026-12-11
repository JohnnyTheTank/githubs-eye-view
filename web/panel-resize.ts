/**
 * The handle on the right edge of the layer panel (docs/features/layer-panel.md, ADR 0042): drag it, or focus it and
 * use the arrow keys, to make the panel wider or narrower. A double click goes back to the default. The width is the
 * custom property `--panel-w`, which the panel, the time slider and the tour card read.
 */
import {
  clampPanelWidth,
  maxPanelWidth,
  PANEL_DEFAULT,
  PANEL_MIN,
  PANEL_WIDTH_KEY,
  storedPanelWidth,
} from "./lib/panel-width.ts";

const STEP = 20;

function read(): string | null {
  try {
    return localStorage.getItem(PANEL_WIDTH_KEY);
  } catch {
    return null;
  }
}

function write(width: number) {
  try {
    if (width === PANEL_DEFAULT) localStorage.removeItem(PANEL_WIDTH_KEY);
    else localStorage.setItem(PANEL_WIDTH_KEY, String(width));
  } catch {
    // Private mode or storage off: the width just isn't remembered.
  }
}

/** `onResize` runs whenever the width on screen changes, e.g. to move the globe's centre with the panel's edge. */
export function setupPanelResize(handle: HTMLElement, onResize: () => void) {
  const root = document.documentElement;
  // What the visitor chose; the width on screen is this within the limits of the current window.
  let wanted = storedPanelWidth(read()) ?? PANEL_DEFAULT;
  let shown = 0;

  function apply() {
    const width = clampPanelWidth(wanted, innerWidth);
    handle.setAttribute("aria-valuemin", String(PANEL_MIN));
    handle.setAttribute("aria-valuemax", String(maxPanelWidth(innerWidth)));
    handle.setAttribute("aria-valuenow", String(width));
    if (width === shown) return;
    shown = width;
    root.style.setProperty("--panel-w", `${width}px`);
    onResize();
  }

  /** Sets a new width from the visitor; kept within the limits, so dragging past one doesn't build up. */
  function choose(width: number, save: boolean) {
    wanted = clampPanelWidth(width, innerWidth);
    apply();
    if (save) write(wanted);
  }

  let startX = 0;
  let startWidth = 0;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startWidth = shown;
    root.classList.add("panel-resizing");
  });
  handle.addEventListener("pointermove", (e) => {
    if (handle.hasPointerCapture(e.pointerId)) choose(startWidth + e.clientX - startX, false);
  });
  const end = (e: PointerEvent) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    handle.releasePointerCapture(e.pointerId);
    root.classList.remove("panel-resizing");
    write(wanted);
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  handle.addEventListener("dblclick", () => choose(PANEL_DEFAULT, true));
  handle.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? STEP * 3 : STEP;
    const to: Record<string, number> = {
      ArrowLeft: shown - step,
      ArrowRight: shown + step,
      Home: PANEL_MIN,
      End: maxPanelWidth(innerWidth),
    };
    if (!(e.key in to)) return;
    e.preventDefault();
    choose(to[e.key], true);
  });
  // A narrower window may squeeze the panel; widening it again gives the chosen width back.
  window.addEventListener("resize", apply);
  apply();
}
