import { describe, expect, it } from "vitest";
import type { GeoFeature } from "../collector/lib/define.ts";
import { markFirstSeen } from "../collector/lib/first-seen.ts";

const at = (title: string, lon: number, firstSeen?: string): GeoFeature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, 1] },
  properties: firstSeen ? { title, firstSeen } : { title },
});
const seen = (features: GeoFeature[]) => features.map((f) => f.properties.firstSeen);

describe("first seen", () => {
  const now = "2026-12-12T05:00:00.000Z";
  const earlier = "2026-12-01T05:00:00.000Z";

  it("knows nothing without a previous result", () => {
    expect(seen(markFirstSeen([at("a", 1)], undefined, now))).toEqual([undefined]);
  });

  it("dates what the previous result does not have and keeps older dates", () => {
    const previous = [at("old", 1), at("known", 2, earlier)];
    const result = markFirstSeen([at("old", 1), at("known", 2), at("new", 3), at("old", 4)], previous, now);
    expect(seen(result)).toEqual([undefined, earlier, now, now]);
  });

  const keyed = (key: string, title: string, lon: number, firstSeen?: string): GeoFeature => {
    const f = at(title, lon, firstSeen);
    return { ...f, properties: { ...f.properties, key } };
  };

  it("knows a feature by its key when it is renamed and moved", () => {
    const previous = [keyed("s1", "Old name", 1, earlier), keyed("s2", "Hall", 2)];
    const result = markFirstSeen(
      [keyed("s1", "New name", 1.001), keyed("s2", "Hall West", 2), keyed("s3", "Hall", 3)],
      previous,
      now,
    );
    expect(seen(result)).toEqual([earlier, undefined, now]);
  });

  it("still knows it by title and position when the key changed", () => {
    expect(seen(markFirstSeen([keyed("new-id", "Hall", 2)], [keyed("old-id", "Hall", 2)], now))).toEqual([undefined]);
  });

  it("dates nothing the first time a source gives keys, and keeps the dates it had", () => {
    const previous = [at("kept", 1, earlier), at("moves", 2)];
    const result = markFirstSeen([keyed("a", "kept", 1), keyed("b", "moves", 2.5)], previous, now);
    expect(seen(result)).toEqual([earlier, undefined]);
  });

  it("compares lines by their first position", () => {
    const line = (end: number): GeoFeature => ({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: [
          [1, 1],
          [end, 2],
        ],
      },
      properties: { title: "route" },
    });
    expect(seen(markFirstSeen([line(9)], [line(5)], now))).toEqual([undefined]);
  });
});
