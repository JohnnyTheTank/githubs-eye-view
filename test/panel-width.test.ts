import { describe, expect, it } from "vitest";
import {
  clampPanelWidth,
  MAP_KEEPS,
  maxPanelWidth,
  PANEL_DEFAULT,
  PANEL_MAX,
  PANEL_MIN,
  storedPanelWidth,
} from "../web/lib/panel-width.ts";

describe("panel width", () => {
  it("keeps a wanted width between the minimum and the maximum", () => {
    expect(clampPanelWidth(100, 1600)).toBe(PANEL_MIN);
    expect(clampPanelWidth(450.4, 1600)).toBe(450);
    expect(clampPanelWidth(2000, 1600)).toBe(PANEL_MAX);
  });

  it("leaves the map its share of a narrower window, but never goes below the default", () => {
    expect(maxPanelWidth(1000)).toBe(1000 - MAP_KEEPS);
    expect(clampPanelWidth(600, 1000)).toBe(1000 - MAP_KEEPS);
    expect(maxPanelWidth(800)).toBe(PANEL_DEFAULT);
    expect(clampPanelWidth(600, 800)).toBe(PANEL_DEFAULT);
  });

  it("reads only a usable stored width", () => {
    expect(storedPanelWidth("480")).toBe(480);
    expect(storedPanelWidth(null)).toBeUndefined();
    expect(storedPanelWidth("")).toBeUndefined();
    expect(storedPanelWidth("wide")).toBeUndefined();
    expect(storedPanelWidth("-5")).toBeUndefined();
  });
});
