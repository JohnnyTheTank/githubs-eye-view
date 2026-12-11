import { describe, expect, it } from "vitest";
import { scaleSize } from "../web/basemap.ts";

describe("label size scaling", () => {
  it("scales a plain size", () => {
    expect(scaleSize(10, 1.5)).toBe(15);
  });

  it("scales the stop outputs of a zoom interpolate and keeps it top-level", () => {
    const size = ["interpolate", ["linear"], ["zoom"], 0, 10, 6, 12];
    expect(scaleSize(size, 1.5)).toEqual(["interpolate", ["linear"], ["zoom"], 0, 15, 6, 18]);
  });

  it("scales the outputs of a zoom step", () => {
    expect(scaleSize(["step", ["zoom"], 10, 5, 12], 2)).toEqual(["step", ["zoom"], 20, 5, 24]);
  });

  it("leaves legacy functions and missing sizes alone", () => {
    expect(scaleSize({ stops: [[0, 10]] }, 2)).toBeUndefined();
    expect(scaleSize(undefined, 2)).toBeUndefined();
  });
});
