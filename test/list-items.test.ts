import { describe, expect, it } from "vitest";
import { distanceKm, distanceText, inView, type View } from "../web/lib/list-items.ts";
import { encodeLayer, type Feature } from "../web/lib/mapdata.ts";

const point = (lon: number, lat: number): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: {},
});
const line = (coordinates: number[][]): Feature => ({
  type: "Feature",
  geometry: { type: "LineString", coordinates },
  properties: {},
});

const view: View = { centre: [10, 50], radiusKm: 1000, area: { w: 5, s: 45, e: 15, n: 55 } };

describe("distanceKm", () => {
  it("is zero on the spot and about 111 km per degree of latitude", () => {
    expect(distanceKm([10, 50], [10, 50])).toBe(0);
    expect(distanceKm([0, 0], [0, 1])).toBeCloseTo(111.19, 1);
  });
  it("goes the short way over the antimeridian", () => {
    expect(distanceKm([179.5, 0], [-179.5, 0])).toBeCloseTo(111.19, 1);
  });
});

describe("inView", () => {
  const file = encodeLayer([point(10, 50), point(12, 52), point(30, 50), point(10.1, 50.1), point(9, 49)]);

  it("keeps what lies in the area, nearest to the centre first, and counts it", () => {
    const { total, spots } = inView(file, view, 10);
    expect(total).toBe(4);
    expect(spots.map((s) => s.index)).toEqual([0, 3, 4, 1]);
  });

  it("returns at most `limit` but still counts all", () => {
    const { total, spots } = inView(file, view, 2);
    expect(total).toBe(4);
    expect(spots.map((s) => s.index)).toEqual([0, 3]);
  });

  it("uses the distance from the centre when there is no area", () => {
    const { spots } = inView(file, { centre: [10, 50], radiusKm: 300 }, 10);
    expect(spots.map((s) => s.index)).toEqual([0, 3, 4, 1]);
    expect(inView(file, { centre: [10, 50], radiusKm: 50 }, 10).spots.map((s) => s.index)).toEqual([0, 3]);
  });

  it("also applies the area filter that is on", () => {
    const { spots } = inView(file, { ...view, within: { w: 9.5, s: 49.5, e: 11, n: 51 } }, 10);
    expect(spots.map((s) => s.index)).toEqual([0, 3]);
  });

  it("lists only what is new when asked to", () => {
    const fresh = encodeLayer([point(10, 50), point(10.1, 50.1)], undefined, undefined, [1]);
    expect(inView(fresh, { ...view, onlyNew: true }, 10).spots.map((s) => s.index)).toEqual([1]);
  });

  it("takes a line when its extent reaches in, and flies to its vertex nearest the centre", () => {
    const lines = encodeLayer([
      line([
        [0, 50],
        [10.5, 50.5],
      ]),
      line([
        [40, 10],
        [41, 11],
      ]),
    ]);
    const { total, spots } = inView(lines, view, 10);
    expect(total).toBe(1);
    expect(spots[0]).toMatchObject({ index: 0, lon: 10.5, lat: 50.5 });
  });

  it("keeps the feature index when points are not stored in order", () => {
    const mixed = encodeLayer([
      line([
        [40, 10],
        [41, 11],
      ]),
      point(10, 50),
    ]);
    expect(inView(mixed, view, 10).spots.map((s) => s.index)).toEqual([1]);
  });
});

describe("distanceText", () => {
  const fmt = (n: number, o: Intl.NumberFormatOptions) => n.toLocaleString("en-GB", o);
  it("writes metres, tenths and whole kilometres", () => {
    expect(distanceText(0.5, fmt)).toBe("500 m");
    expect(distanceText(4.26, fmt)).toBe("4.3 km");
    expect(distanceText(1234.5, fmt)).toBe("1,235 km");
  });
});
