import { describe, expect, it } from "vitest";
import { compact, imageUrl, num, pick, point, validLonLat } from "../collector/lib/define.ts";

describe("define helpers", () => {
  it("parses numbers with commas and whitespace", () => {
    expect(num(" 12,5 ")).toBe(12.5);
    expect(num("x")).toBeUndefined();
    expect(num(7)).toBe(7);
  });

  it("rejects invalid and null-island coordinates", () => {
    expect(validLonLat(200, 10)).toBeUndefined();
    expect(validLonLat(0, 0)).toBeUndefined();
    expect(validLonLat("13.4", "52.5")).toEqual([13.4, 52.5]);
  });

  it("builds point features and drops invalid ones", () => {
    const fs = compact([point(13.4, 52.5, { title: "Berlin" }), point(null, 1, { title: "bad" })]);
    expect(fs).toHaveLength(1);
    expect(fs[0].geometry).toEqual({ type: "Point", coordinates: [13.4, 52.5] });
  });

  it("picks primitive fields and shortens long strings", () => {
    const out = pick({ a: 1, b: "", c: { x: 1 }, d: "y".repeat(300) }, ["a", "b", "c", "d"]);
    expect(out.a).toBe(1);
    expect(out.b).toBeUndefined();
    expect(out.c).toBeUndefined();
    expect(String(out.d)).toHaveLength(198);
  });
});

describe("imageUrl", () => {
  it("takes one https address and nothing else", () => {
    expect(imageUrl("https://example.org/cam.jpg?x=1")).toBe("https://example.org/cam.jpg?x=1");
    for (const bad of ["http://example.org/cam.jpg", "https://a.org/1.jpg;https://a.org/2.jpg", "https://a b", ""]) {
      expect(imageUrl(bad)).toBeUndefined();
    }
    expect(imageUrl(undefined)).toBeUndefined();
  });
});
