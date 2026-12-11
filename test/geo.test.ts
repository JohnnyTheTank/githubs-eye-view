import { describe, expect, it } from "vitest";
import {
  decodePolyline,
  geohashCenter,
  mercatorToLonLat,
  packedDegMin,
  parseDegMinString,
  sample,
} from "../collector/lib/geo.ts";

describe("geo helpers", () => {
  it("converts web mercator to lon/lat", () => {
    const [lon, lat] = mercatorToLonLat(-11686426.6, 4828455.4);
    expect(lon).toBeCloseTo(-104.98, 1);
    expect(lat).toBeCloseTo(39.74, 1);
  });

  it("decodes packed degree-minutes", () => {
    expect(packedDegMin(-2319)).toBeCloseTo(-23.3167, 3);
    expect(packedDegMin(6512)).toBeCloseTo(65.2, 3);
  });

  it("parses degree-minute strings", () => {
    expect(parseDegMinString("65°12'S")).toBeCloseTo(-65.2, 3);
    expect(parseDegMinString("23 19 W")).toBeCloseTo(-23.3167, 3);
    expect(parseDegMinString("10.5")).toBeCloseTo(10.5, 3);
  });

  it("decodes Google polylines", () => {
    // Example from Google's documentation
    const pts = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
    expect(pts[0][0]).toBeCloseTo(-120.2, 4);
    expect(pts[0][1]).toBeCloseTo(38.5, 4);
    expect(pts).toHaveLength(3);
  });

  it("finds the centre of a geohash", () => {
    const [lon, lat] = geohashCenter("u33");
    expect(lon).toBeGreaterThan(12);
    expect(lon).toBeLessThan(15);
    expect(lat).toBeGreaterThan(52);
    expect(lat).toBeLessThan(54);
  });
});

describe("sample", () => {
  const list = Array.from({ length: 10 }, (_, i) => i);

  it("takes items at even steps across the whole list", () => {
    expect(sample(list, 4)).toEqual([0, 2, 5, 7]);
    expect(sample(list, 20)).toBe(list);
    expect(
      sample(
        Array.from({ length: 12_000 }, (_, i) => i),
        8000,
      ),
    ).toHaveLength(8000);
  });
});
