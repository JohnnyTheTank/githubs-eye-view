import { describe, expect, it } from "vitest";
import { mergeFeatures } from "../web/lib/catalogue.ts";
import { freshFlags } from "../web/lib/fresh.ts";
import { decodeLayer, encodeLayer, type Feature } from "../web/lib/mapdata.ts";

const now = Date.parse("2026-12-12T06:00:00Z");
const at = (lon: number, firstSeen?: string): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, 1] },
  properties: firstSeen ? { title: "x", firstSeen } : { title: "x" },
});
const yesterday = "2026-12-11T05:00:00Z";
const lastWeek = "2026-12-04T05:00:00Z";

describe("new features", () => {
  it("are those first seen within the last day and a half", () => {
    const list = [at(1), at(2, yesterday), at(3, lastWeek), at(4)];
    expect(freshFlags(list, now)).toEqual([false, true, false, false]);
  });

  it("are none in a dataset that is almost entirely new", () => {
    expect(freshFlags([at(1, yesterday), at(2, yesterday), at(3)], now)).toEqual([false, false, false]);
  });

  it("are found per dataset of a merged layer and reach the map", () => {
    const { features, size, ranges, fresh } = mergeFeatures(
      [
        [at(1), at(2, yesterday)],
        [at(3, yesterday), at(4, yesterday)],
      ],
      undefined,
      now,
    );
    expect(fresh).toEqual([1]);
    const drawn = decodeLayer(encodeLayer(features, size, ranges, fresh));
    expect(drawn.features.map((f) => f.properties?.n)).toEqual([undefined, 1, undefined, undefined]);
  });
});
