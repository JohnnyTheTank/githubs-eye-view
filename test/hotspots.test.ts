import { describe, expect, it } from "vitest";
import { findHotspots, type HotspotLayer, placeName, pointsOf, withoutCentres } from "../web/lib/hotspots.ts";
import type { Feature } from "../web/lib/mapdata.ts";

const layer = (id: string, theme: HotspotLayer["theme"], ...points: [number, number][]): HotspotLayer => ({
  id,
  theme,
  points,
});

const feature = (type: string, coordinates: unknown): Feature => ({
  type: "Feature",
  geometry: { type, coordinates },
  properties: {},
});

/** Three themes over Odesa (30.7 E, 46.5 N), and two over Perth that are not enough. */
const world: HotspotLayer[] = [
  layer("air-raid", "security", [30.7, 46.5], [30.9, 46.2], [24, 49]),
  layer("outages", "energy", [30.5, 46.9]),
  layer("jamming", "flights", [30.2, 46.1], [115.8, -31.9]),
  layer("ships", "ships", [115.9, -31.5], [-40, 20]),
];

describe("findHotspots", () => {
  it("keeps cells where at least three themes light up", () => {
    const found = findHotspots(world);
    expect(found).toHaveLength(1);
    const [odesa] = found;
    expect(odesa.themes.sort()).toEqual(["energy", "flights", "security"]);
    expect(odesa.layers.map(([id]) => id).sort()).toEqual(["air-raid", "jamming", "outages"]);
    expect(odesa.lon).toBe(30.5);
    expect(odesa.lat).toBe(46.5);
  });

  it("counts a theme once however many layers it has", () => {
    const twoThemes = [
      layer("a", "security", [10.5, 10.5]),
      layer("b", "security", [10.6, 10.6]),
      layer("c", "energy", [10.2, 10.2]),
    ];
    expect(findHotspots(twoThemes)).toEqual([]);
    expect(findHotspots(twoThemes, { minThemes: 2 })).toHaveLength(1);
  });

  it("counts the features of a layer in the cell", () => {
    const [h] = findHotspots([
      layer("a", "security", [10.5, 10.5], [10.6, 10.6], [10.7, 10.7]),
      layer("b", "energy", [10.2, 10.2]),
      layer("c", "ships", [10.1, 10.9]),
      layer("elsewhere", "space", [100, 10]),
    ]);
    expect(h.layers.find(([id]) => id === "a")?.[1]).toBe(3);
  });

  it("scores a rare layer above one that is lit nearly everywhere", () => {
    const everywhere = Array.from({ length: 40 }, (_, i): [number, number] => [-170 + i * 8.5, -60 + (i % 7) * 15]);
    const common = layer("common", "ships", [20.5, 20.5], ...everywhere);
    const rare = layer("rare", "ships", [20.5, 20.5]);
    const [h] = findHotspots([common, rare, layer("x", "energy", [20.5, 20.5]), layer("y", "space", [20.5, 20.5])]);
    const weights = new Map(h.layers.map(([id], i) => [id, i]));
    expect(weights.get("rare")).toBeLessThan(weights.get("common") as number);
  });

  it("ranks by score and keeps at most `top`", () => {
    const layers: HotspotLayer[] = [];
    // Five spots far apart; the ones with more features score higher.
    for (let k = 0; k < 5; k++) {
      const at: [number, number] = [-100 + k * 40 + 0.5, 0.5];
      layers.push(layer(`a${k}`, "security", ...Array.from({ length: k + 1 }, () => at)));
      layers.push(layer(`b${k}`, "energy", at));
      layers.push(layer(`c${k}`, "ships", at));
    }
    const found = findHotspots(layers, { top: 3 });
    expect(found).toHaveLength(3);
    expect(found.map((h) => h.lon)).toEqual([...found.map((h) => h.lon)].sort((a, b) => b - a));
    expect(found[0].score).toBeGreaterThanOrEqual(found[1].score);
  });

  it("merges neighbouring cells into the better one", () => {
    const found = findHotspots([
      layer("a", "security", [30.5, 46.5], [31.5, 46.5], [31.5, 47.5]),
      layer("b", "energy", [30.5, 46.5], [31.5, 47.5]),
      layer("c", "ships", [30.5, 46.5], [31.5, 46.5]),
    ]);
    expect(found).toHaveLength(1);
  });

  it("treats the antimeridian as no edge", () => {
    const found = findHotspots([
      layer("a", "security", [179.6, 10.5], [-179.6, 10.5]),
      layer("b", "energy", [179.6, 10.5], [-179.6, 10.5]),
      layer("c", "ships", [179.6, 10.5], [-179.6, 10.5]),
    ]);
    expect(found).toHaveLength(1);
  });

  it("frames the cell with a margin for the area filter, within the world", () => {
    const [h] = findHotspots(world);
    expect(h.area).toEqual({ w: 29.5, s: 45.5, e: 31.5, n: 47.5 });
    const [edge] = findHotspots([
      layer("a", "security", [-179.9, 89.9]),
      layer("b", "energy", [-179.9, 89.9]),
      layer("c", "ships", [-179.9, 89.9]),
    ]);
    expect(edge.area.w).toBe(-180);
    expect(edge.area.n).toBe(90);
  });

  it("finds nothing in an empty world", () => {
    expect(findHotspots([])).toEqual([]);
    expect(findHotspots([layer("a", "security")])).toEqual([]);
  });

  it("is the same for the same layers in any order", () => {
    expect(findHotspots([...world].reverse())).toEqual(findHotspots(world));
  });
});

describe("pointsOf", () => {
  it("takes points and centres of small lines and areas", () => {
    const points = pointsOf([
      feature("Point", [10, 20]),
      feature("MultiPoint", [
        [1, 2],
        [3, 4],
      ]),
      feature("LineString", [
        [10, 10],
        [12, 12],
      ]),
      feature("Polygon", [
        [
          [0, 0],
          [2, 0],
          [2, 2],
          [0, 0],
        ],
      ]),
    ]);
    expect(points).toEqual([
      [10, 20],
      [1, 2],
      [3, 4],
      [11, 11],
      [1, 1],
    ]);
  });

  it("leaves out lines and areas too wide to name one place", () => {
    expect(
      pointsOf([
        feature("LineString", [
          [-20, 10],
          [40, 12],
        ]),
      ]),
    ).toEqual([]);
  });
});

describe("withoutCentres", () => {
  it("drops points at a country's centre, which stand for the whole country", () => {
    const centres: [number, number][] = [[8.2275, 46.8182]];
    expect(
      withoutCentres(
        [
          [8.2275, 46.8182],
          [8.4, 46.9],
          [30, 50],
        ],
        centres,
      ),
    ).toEqual([
      [8.4, 46.9],
      [30, 50],
    ]);
  });
});

describe("placeName", () => {
  const cities = [
    { name: "Odesa", country: "Ukraine", lon: 30.73, lat: 46.48 },
    { name: "Mykolaiv", country: "Ukraine", lon: 32, lat: 46.97 },
    { name: "Fiji City", country: "Fiji", lon: 179.9, lat: -17 },
  ];

  it("names the nearest city", () => {
    expect(placeName(30.5, 46.5, cities)).toBe("Odesa, Ukraine");
  });

  it("prefers the big city over a district or town beside it", () => {
    const withSize = [
      { name: "Moldavanka", country: "Ukraine", lon: 30.74, lat: 46.46, pop: 60_000 },
      { name: "Odesa", country: "Ukraine", lon: 30.73, lat: 46.48, pop: 1_000_000 },
      { name: "Chornomorsk", country: "Ukraine", lon: 30.66, lat: 46.3, pop: 60_000 },
    ];
    expect(placeName(30.74, 46.46, withSize)).toBe("Odesa, Ukraine");
  });

  it("falls back to the nearest city when none is close", () => {
    const far = [
      { name: "Small", country: "X", lon: 10, lat: 10, pop: 60_000 },
      { name: "Bigger", country: "X", lon: 11.2, lat: 10, pop: 900_000 },
    ];
    expect(placeName(10.9, 10, far)).toBe("Bigger, X");
    expect(placeName(10.6, 10, far)).toBe("Small, X");
  });

  it("names none when no city is near", () => {
    expect(placeName(-40, 20, cities)).toBeUndefined();
  });

  it("measures across the antimeridian", () => {
    expect(placeName(-179.9, -17, cities)).toBe("Fiji City, Fiji");
  });
});
