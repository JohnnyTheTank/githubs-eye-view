import { describe, expect, it } from "vitest";
import { type Area, areaIn, areaParam, filterToArea, inArea, overlaps } from "../web/lib/area.ts";
import { decodeLayer, encodeLayer, type Feature } from "../web/lib/mapdata.ts";

const dachau: Area = { w: 11.3, s: 48.2, e: 11.6, n: 48.3 };
/** Across the antimeridian: Fiji to Samoa. */
const pacific: Area = { w: 175, s: -20, e: -170, n: -10 };

const point = (lon: number, lat: number): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: {},
});
const line = (...coords: [number, number][]): Feature => ({
  type: "Feature",
  geometry: { type: "LineString", coordinates: coords },
  properties: {},
});
const square = (w: number, s: number, e: number, n: number): Feature => ({
  type: "Feature",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [w, s],
        [e, s],
        [e, n],
        [w, n],
        [w, s],
      ],
    ],
  },
  properties: {},
});

describe("area", () => {
  it("knows which points lie inside, also across the antimeridian", () => {
    expect(inArea(11.43, 48.26, dachau)).toBe(true);
    expect(inArea(11.58, 48.14, dachau)).toBe(false); // Munich, just south
    expect(inArea(178, -15, pacific)).toBe(true);
    expect(inArea(-172, -14, pacific)).toBe(true);
    expect(inArea(0, -15, pacific)).toBe(false);
  });

  it("tests extents for overlap", () => {
    expect(overlaps({ w: 11, s: 48, e: 11.4, n: 48.25 }, dachau)).toBe(true);
    expect(overlaps({ w: 12, s: 48, e: 13, n: 49 }, dachau)).toBe(false);
    expect(overlaps({ w: 179, s: -16, e: 179.5, n: -15 }, pacific)).toBe(true);
    expect(overlaps({ w: 10, s: -16, e: 20, n: -15 }, pacific)).toBe(false);
  });

  it("keeps points inside and lines and areas that reach in, from a map file", () => {
    const features = [
      point(11.43, 48.26),
      point(13.4, 52.5),
      // A line passing through the area with no vertex inside it.
      line([11.0, 48.25], [12.0, 48.25]),
      line([13, 52], [14, 53]),
      square(11.5, 48.1, 11.7, 48.22),
      square(0, 0, 1, 1),
    ];
    const kept = filterToArea(decodeLayer(encodeLayer(features)), dachau).features;
    expect(kept.map((f) => f.geometry.type)).toEqual(["Point", "MultiLineString", "MultiPolygon"]);
    // The feature indexes stay, so popups still find the details.
    expect(kept.map((f) => f.properties?.i)).toEqual([0, 2, 4]);
  });

  it("writes and reads the URL parameter", () => {
    expect(areaParam({ w: 11.312345, s: 48.2, e: 11.6, n: 48.3 })).toBe("area=11.3123,48.2,11.6,48.3");
    const read = (q: string) => areaIn(new URLSearchParams(q));
    expect(read(areaParam(dachau))).toEqual(dachau);
    expect(read("area=175,-20,-170,-10")).toEqual(pacific);
    for (const junk of ["", "area=", "area=1,2,3", "area=a,b,c,d", "area=1,2,,4", "area=0,50,1,40", "area=0,0,200,1"]) {
      expect(read(junk)).toBeUndefined();
    }
  });
});
