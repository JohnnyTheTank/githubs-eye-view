import { describe, expect, it } from "vitest";
import {
  arcGeometry,
  areaGeometry,
  circleRing,
  distanceKm,
  extent,
  notamCoords,
  notamTime,
  parseQLine,
  qSubject,
  scrubContacts,
  tally,
  thinRing,
  unwrapRing,
} from "../../collector/sources/_air-space.ts";
import { boardRoutes } from "../../collector/sources/_board.ts";

describe("_air-space", () => {
  it("measures great-circle distances", () => {
    // Berlin to Paris is about 878 km.
    expect(distanceKm([13.4, 52.52], [2.35, 48.86])).toBeCloseTo(878, -1);
  });

  it("cuts arcs at the antimeridian", () => {
    const arc = arcGeometry([170, 0], [-170, 0]);
    expect(arc.type).toBe("MultiLineString");
    expect(arcGeometry([0, 0], [10, 0]).type).toBe("LineString");
  });

  it("draws closed rings that stay continuous", () => {
    const ring = circleRing(179.9, 0, 100, 8);
    expect(ring).toHaveLength(9);
    expect(ring[0]).toEqual(ring[8]);
    expect(Math.max(...ring.map((p) => p[0]))).toBeGreaterThan(180);
    expect(
      unwrapRing([
        [179, 0],
        [-179, 1],
        [-179, -1],
      ]).map((p) => p[0]),
    ).toEqual([179, 181, 181, 179]);
  });

  it("reads NOTAM text", () => {
    const [[lon, lat]] = notamCoords("AREA N3643E09707 ACTIVE");
    expect([lon, lat]).toEqual([97 + 7 / 60, 36 + 43 / 60]);
    const q = parseQLine("Q) EGTT/QWMLW/IV/BO/W/000/050/5130N00010W002");
    expect(q).toMatchObject({ fir: "EGTT", code: "QWMLW", radiusKm: 2 * 1.852 });
    expect(q?.lon).toBeCloseTo(-1 / 6);
    expect(qSubject("QWMLW")).toBe("Missile, gun or rocket firing");
    expect(qSubject("QRXXX")).toBe("Airspace restriction");
    expect(notamTime("2612111300")?.toISOString()).toBe("2026-12-11T13:00:00.000Z");
    expect(notamTime("PERM")).toBeUndefined();
  });

  it("removes contact details", () => {
    expect(scrubContacts("Firing range active. For further info contact the range officer on +44 1234 567890")).toBe(
      "Firing range active.",
    );
    expect(scrubContacts("Balloon release 1200-1300, ops 01234 567 890, someone@example.org")).not.toMatch(
      /567|example/,
    );
  });

  it("counts, thins and shrinks", () => {
    expect(tally(["b", "a", "b"])).toEqual([
      ["b", 2],
      ["a", 1],
    ]);
    const dense = circleRing(0, 0, 500, 200);
    expect(thinRing(dense).length).toBeLessThanOrEqual(42);
    expect(thinRing(dense).at(-1)).toEqual(dense.at(-1));
    expect(extent(dense).radiusKm).toBeCloseTo(500, -1);
    expect(areaGeometry(dense).type).toBe("Polygon");
    expect(areaGeometry(circleRing(0, 0, 2)).type).toBe("Point");
  });
});

describe("_board", () => {
  const home = { name: "Home", at: [0, 0] as [number, number] };

  it("makes one line per connected city", () => {
    const [line] = boardRoutes(
      home,
      [
        { place: "Far", to: [10, 0], airline: "AA", departure: true, delayMin: 10 },
        { place: "Far", to: [10, 0], airline: "BB", departure: false, delayMin: -4, cancelled: true },
        { place: "Nowhere", to: undefined, departure: true },
      ],
      "2026-12-11",
    );
    expect(line.properties).toMatchObject({ title: "Home ↔ Far", value: 2, label: "2 flights" });
    expect(line.properties.extra).toMatchObject({ departures: 1, arrivals: 1, cancelled: 1, avg_delay_min: 5 });
  });

  it("fails when nothing can be drawn", () => {
    expect(() => boardRoutes(home, [], "2026-12-11")).toThrow(/no routes/);
  });
});
