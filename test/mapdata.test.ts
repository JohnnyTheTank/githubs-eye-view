import { describe, expect, it } from "vitest";
import {
  DETAIL_CHUNK,
  decodeLayer,
  detailChunks,
  encodeLayer,
  type Feature,
  simplify,
  sizeRange,
  sizes,
} from "../web/lib/mapdata.ts";

const feature = (type: string, coordinates: unknown, properties: Record<string, unknown> = {}): Feature => ({
  type: "Feature",
  geometry: { type, coordinates },
  properties,
});

describe("compact layer files", () => {
  it("keeps points to four decimals and remembers their index", () => {
    const features = [feature("Point", [13.404954, 52.520008], { value: 1 }), feature("Point", [-74.006, 40.7128])];
    const out = decodeLayer(encodeLayer(features));
    expect(out.features.map((f) => f.geometry.coordinates)).toEqual([
      [13.405, 52.52],
      [-74.006, 40.7128],
    ]);
    expect(out.features.map((f) => f.properties?.i)).toEqual([0, 1]);
    expect(encodeLayer(features).pt?.i).toBeUndefined();
  });

  it("round-trips lines and polygons next to points", () => {
    const features = [
      feature("LineString", [
        [0, 0],
        [1, 1],
        [2, 0],
      ]),
      feature("Point", [5, 5]),
      feature("Polygon", [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ]),
    ];
    const map = encodeLayer(features);
    expect(map.pt?.i).toEqual([1]);
    const byIndex = new Map(decodeLayer(map).features.map((f) => [f.properties?.i, f.geometry]));
    expect(byIndex.get(0)?.coordinates).toEqual([
      [
        [0, 0],
        [1, 1],
        [2, 0],
      ],
    ]);
    expect(byIndex.get(2)?.coordinates).toEqual([
      [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    ]);
  });

  it("drops points on straight stretches only", () => {
    expect(
      simplify([
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
      ]),
    ).toEqual([
      [0, 0],
      [2, 0],
      [2, 1],
    ]);
  });

  it("scales sizes to 0..100 and uses a default without values", () => {
    expect(sizes([feature("Point", [0, 1], { value: 10 }), feature("Point", [0, 1], { value: 20 })])).toEqual([0, 100]);
    expect(sizes([feature("Point", [0, 1])])).toEqual([35]);
  });

  it("cuts details into chunks in feature order", () => {
    const features = Array.from({ length: DETAIL_CHUNK + 1 }, (_, i) => feature("Point", [1, 1], { title: `${i}` }));
    const chunks = detailChunks(features);
    expect(chunks.map((c) => c.length)).toEqual([DETAIL_CHUNK, 1]);
    expect(chunks[1][0]).toEqual({ title: `${DETAIL_CHUNK}` });
  });
});

describe("size range", () => {
  const points = (...values: number[]) => values.map((value) => feature("Point", [1, 1], { value }));

  it("names the values behind the smallest and largest size", () => {
    expect(sizeRange(points(2, 5, 9))).toEqual({ lo: 2, hi: 9 });
  });

  it("says when outliers are cut off", () => {
    const many = Array.from({ length: 101 }, (_, i) => i);
    expect(sizeRange(points(...many))).toEqual({ lo: 2, hi: 99, below: true, above: true });
  });

  it("is silent when all dots are alike", () => {
    expect(sizeRange(points(3, 3))).toBeNull();
    expect(sizeRange([feature("Point", [1, 1])])).toBeNull();
    expect(encodeLayer(points(3, 3)).r).toBeUndefined();
  });
});
