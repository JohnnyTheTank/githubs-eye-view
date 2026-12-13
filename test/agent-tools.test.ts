import { describe, expect, it } from "vitest";
import {
  describeFeature,
  describeLayer,
  distanceKm,
  MAX_FEATURES,
  parseArea,
  parseDay,
  pickFeatures,
  resolveLayers,
  suggest,
  TOOLS,
} from "../web/lib/agent-tools.ts";
import type { LayerEntry } from "../web/lib/catalogue.ts";
import type { Feature } from "../web/lib/mapdata.ts";

const layer = (id: string, theme: string, count = 1, sources = [id]): LayerEntry =>
  ({
    id,
    name: id.replace(/-/g, " "),
    theme,
    count,
    description: `About ${id}`,
    sources: sources.map((x) => ({ id: x, name: x, repo: `someone/${x}`, unit: "km" })),
  }) as unknown as LayerEntry;

const layers = [
  layer("earthquakes", "hazards"),
  layer("wildfires", "hazards"),
  layer("ship-positions", "ships"),
  layer("empty-one", "ships", 0),
  layer("gps-jamming", "flights"),
  layer("merged", "culture", 1, ["old-x", "old-y"]),
];

const point = (lon: number, lat: number, i: number, v = 0.5, n = false): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { i, _v: v, ...(n && { n: 1 }) },
});

describe("tool definitions", () => {
  it("have names WebMCP accepts, descriptions and object schemas", () => {
    const names = TOOLS.map((t) => t.name);
    expect(new Set(names).size).toBe(names.length);
    for (const t of TOOLS) {
      expect(t.name).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
      expect(t.description.length).toBeGreaterThan(20);
      expect(t.inputSchema.type).toBe("object");
      // Registration serialises the schema; it must survive JSON.
      expect(JSON.parse(JSON.stringify(t.inputSchema))).toEqual(t.inputSchema);
    }
  });

  it("mark the tools that only read, and those that return third-party text", () => {
    const by = Object.fromEntries(TOOLS.map((t) => [t.name, t]));
    expect(by.list_layers.annotations?.readOnlyHint).toBe(true);
    expect(by.find_features.annotations?.untrustedContentHint).toBe(true);
    expect(by.open_feature.annotations?.untrustedContentHint).toBe(true);
    expect(by.search_things.annotations?.readOnlyHint).toBe(true);
    expect(by.search_things.annotations?.untrustedContentHint).toBe(true);
    expect(by.show_layers.annotations?.readOnlyHint).toBeUndefined();
  });
});

describe("resolveLayers", () => {
  it("unites ids, a theme and a preset, and leaves out layers without data", () => {
    const r = resolveLayers({ layers: ["gps-jamming"], theme: "ships" }, layers, []);
    expect(r.ids.sort()).toEqual(["gps-jamming", "ship-positions"]);
    expect(r.empty).toEqual(["empty-one"]);
    expect(r.unknown).toEqual([]);
  });

  it("knows the toolbar's presets and old source ids of merged layers", () => {
    expect(resolveLayers({ preset: "highlights" }, layers, ["earthquakes", "gone"]).ids).toEqual(["earthquakes"]);
    expect(resolveLayers({ preset: "all" }, layers, []).ids).toHaveLength(5);
    expect(resolveLayers({ preset: "none" }, layers, []).ids).toEqual([]);
    expect(resolveLayers({ preset: "osint" }, layers, []).ids).toContain("gps-jamming");
    expect(resolveLayers({ layers: ["old-y"] }, layers, []).ids).toEqual(["merged"]);
  });

  it("reports ids that name nothing, and suggests layers that share a word", () => {
    expect(resolveLayers({ layers: ["quakes"] }, layers, []).unknown).toEqual(["quakes"]);
    expect(suggest("ships", layers)).toEqual([]);
    expect(suggest("ship-tracks", layers)).toEqual(["ship-positions"]);
  });
});

describe("parsing filters", () => {
  it("accepts only the past days the site has", () => {
    expect(parseDay("latest", ["2026-12-10"])).toBeUndefined();
    expect(parseDay("2026-12-10", ["2026-12-10"])).toBe("2026-12-10");
    expect(() => parseDay("2026-01-01", ["2026-12-10"])).toThrow(/2026-12-10/);
  });

  it("turns a box into an area, across the antimeridian too, and refuses broken ones", () => {
    expect(parseArea({ west: 170, south: -20, east: -170, north: 0 })).toEqual({ w: 170, s: -20, e: -170, n: 0 });
    expect(() => parseArea({ west: 0, south: 10, east: 5, north: 5 })).toThrow();
    expect(() => parseArea({ west: 200, south: 0, east: 5, north: 5 })).toThrow();
  });
});

describe("pickFeatures", () => {
  const lisbon: [number, number] = [-9.14, 38.72];
  const madrid: [number, number] = [-3.7, 40.42];
  const data = [
    { layer: "earthquakes", features: [point(...madrid, 0, 0.9), point(...lisbon, 1, 0.1, true)] },
    {
      layer: "wildfires",
      features: [
        {
          type: "Feature",
          geometry: {
            type: "MultiLineString",
            coordinates: [
              [
                [10, 50],
                [-9, 38.7],
              ],
            ],
          },
          properties: { i: 7, _v: 0.3 },
        } as Feature,
      ],
    },
  ];

  it("measures distances on the globe", () => {
    expect(distanceKm(lisbon, madrid)).toBeGreaterThan(490);
    expect(distanceKm(lisbon, madrid)).toBeLessThan(510);
  });

  it("sorts by distance when near is given, measuring a line at its nearest vertex", () => {
    const picks = pickFeatures(data, { near: { lon: lisbon[0], lat: lisbon[1] } });
    expect(picks.map((p) => `${p.layer}#${p.index}`)).toEqual(["earthquakes#1", "wildfires#7", "earthquakes#0"]);
    expect(picks[1].at).toEqual([-9, 38.7]);
    expect(picks[0].distanceKm).toBe(0);
  });

  it("keeps to the radius, the area and new features, and sorts by size otherwise", () => {
    expect(pickFeatures(data, { near: { lon: lisbon[0], lat: lisbon[1], radius_km: 100 } })).toHaveLength(2);
    // A line counts when its extent overlaps the area, as on the map.
    expect(pickFeatures(data, { area: { w: -5, s: 39, e: 0, n: 42 } }).map((p) => p.index)).toEqual([0, 7]);
    expect(pickFeatures(data, { area: { w: -10, s: 38, e: -8, n: 39 } }).map((p) => p.index)).toEqual([7, 1]);
    expect(pickFeatures(data, { newOnly: true }).map((p) => p.index)).toEqual([1]);
    expect(pickFeatures(data, {}).map((p) => p.size)).toEqual([0.9, 0.3, 0.1]);
  });

  it("never returns more than the limit allows", () => {
    const many = [{ layer: "x", features: Array.from({ length: 200 }, (_, i) => point(0, 0, i)) }];
    expect(pickFeatures(many, {})).toHaveLength(20);
    expect(pickFeatures(many, { limit: 500 })).toHaveLength(MAX_FEATURES);
  });
});

describe("describing for an agent", () => {
  const pick = { layer: "merged", index: 3, at: [1.234567, 2.345678] as [number, number], size: 1, isNew: true };

  it("gives a feature's details with the unit and repository of its own source", () => {
    const d = describeFeature(
      pick,
      { title: "A thing", value: 4, _s: 1, url: "javascript:alert(1)", extra: { a: 1 } },
      layers[5],
      "2026-12-10",
    );
    expect(d).toMatchObject({
      title: "A thing",
      value: 4,
      unit: "km",
      new: true,
      as_of: "2026-12-10",
      lat: 2.3457,
      lon: 1.2346,
      details: { a: 1 },
      source: { name: "old-y", repo: "https://github.com/someone/old-y" },
    });
    // Only web links come through.
    expect(d).not.toHaveProperty("url");
  });

  it("gives a camera's live picture for today only, and only over https", () => {
    const pick = { layer: "merged", index: 0, at: [1, 2] as [number, number], size: 1, isNew: false };
    const image = "https://example.org/cam.jpg";
    expect(describeFeature(pick, { title: "Cam", image }, layers[5])).toMatchObject({ live_image: image });
    expect(describeFeature(pick, { title: "Cam", image }, layers[5], "2026-12-10")).not.toHaveProperty("live_image");
    const http = { title: "Cam", image: "http://example.org/cam.jpg" };
    expect(describeFeature(pick, http, layers[5])).not.toHaveProperty("live_image");
  });

  it("shortens long layer descriptions", () => {
    const long = { ...layers[0], description: "x".repeat(400) };
    expect(describeLayer(long, true).description).toHaveLength(158);
    expect(describeLayer(layers[0], false)).toMatchObject({ id: "earthquakes", shown: false });
  });
});
