import { describe, expect, it } from "vitest";
import type { Feature } from "../web/lib/mapdata.ts";
import { buildSeries, nameOf, seriesChunks, sparkline } from "../web/lib/series.ts";

const at = (
  title: string,
  value: number | undefined,
  extra: Record<string, unknown> = {},
  lon = 10,
  lat = 50,
): Feature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [lon, lat] },
  properties: { title, ...(value !== undefined && { value }), ...extra },
});

describe("nameOf", () => {
  it("prefers the key and keeps merged sources apart", () => {
    expect(nameOf(at("A", 1, { key: "k1" }))).toBe(nameOf(at("Renamed", 1, { key: "k1" }, 11, 51)));
    expect(nameOf(at("A", 1, { key: "k1", _s: 1 }))).not.toBe(nameOf(at("A", 1, { key: "k1", _s: 0 })));
  });

  it("falls back to title and first position, also of a line or an area", () => {
    expect(nameOf(at("A", 1))).not.toBe(nameOf(at("A", 1, {}, 10.0001)));
    const line: Feature = {
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: [
          [1, 2],
          [3, 4],
        ],
      },
      properties: { title: "L" },
    };
    expect(nameOf(line)).toBe("0|look:L|1,2");
  });
});

describe("buildSeries", () => {
  it("lines up the values with the days and ends with today", () => {
    const today = [at("A", 3)];
    const past = [[at("A", 1)], [at("A", 2)]];
    expect([...buildSeries(today, past)]).toEqual([[0, [1, 2, 3]]]);
  });

  it("leaves a gap where the feature was not there", () => {
    expect([...buildSeries([at("A", 3)], [[at("A", 1)], [], [at("B", 9)]])]).toEqual([[0, [1, null, null, 3]]]);
    expect([...buildSeries([at("A", 3)], [undefined, [at("A", 1)]])]).toEqual([[0, [null, 1, 3]]]);
  });

  it("needs two values that differ", () => {
    expect(buildSeries([at("A", 3)], [[at("B", 1)]]).size).toBe(0);
    expect(buildSeries([at("A", 3)], [[at("A", 3)], [at("A", 3)]]).size).toBe(0);
  });

  it("ignores features without a number", () => {
    expect(buildSeries([at("A", undefined)], [[at("A", 1)]]).size).toBe(0);
    expect(buildSeries([at("A", 2)], [[at("A", undefined)]]).size).toBe(0);
  });

  it("skips names that cannot be told apart", () => {
    const twins = [at("A", 3), at("A", 4)];
    expect(buildSeries(twins, [[at("A", 1)]]).size).toBe(0);
    // Twins on a past day are no use either; the feature just has no value there.
    expect([...buildSeries([at("A", 3)], [[at("A", 1), at("A", 2)], [at("A", 5)]])]).toEqual([[0, [null, 5, 3]]]);
  });

  it("keeps four significant digits", () => {
    expect([...buildSeries([at("A", 1.234567)], [[at("A", 1234.5678)]])]).toEqual([[0, [1235, 1.235]]]);
  });

  it("follows a feature by its key when it moves", () => {
    const [[, values]] = [...buildSeries([at("A", 2, { key: "x" }, 10.5)], [[at("A", 1, { key: "x" })]])];
    expect(values).toEqual([1, 2]);
  });
});

describe("seriesChunks", () => {
  it("cuts by the chunks of the detail files and leaves out chunks without series", () => {
    const today = Array.from({ length: 600 }, (_, k) => at(`S${k}`, 2, {}, k / 100, 0));
    const past = [today.map((f, k) => (k === 10 || k === 520 ? at(f.properties!.title, 1, {}, k / 100, 0) : f))];
    const chunks = seriesChunks(today, past, ["2026-12-10", "2026-12-11"]);
    expect([...chunks.keys()]).toEqual([0, 2]);
    expect(chunks.get(0)).toEqual({ d: ["2026-12-10", "2026-12-11"], s: { 10: [1, 2] } });
    expect(Object.keys(chunks.get(2)!.s)).toEqual(["520"]);
  });
});

describe("sparkline", () => {
  const days = ["2026-12-09", "2026-12-10", "2026-12-11"];

  it("draws a line from the lowest to the highest value", () => {
    const line = sparkline(days, [1, 3, 2], 100, 20, 0)!;
    expect(line.path).toBe("M0 20L50 0L100 10");
    expect([line.min, line.max, line.span]).toEqual([1, 3, 3]);
    expect(line.dots).toHaveLength(3);
  });

  it("puts days where they are in time and breaks the line at a gap", () => {
    const line = sparkline(["2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"], [1, 2, 3, 4], 90, 10, 0)!;
    expect(line.dots.map((d) => d.x)).toEqual([0, 22.5, 67.5, 90]);
    expect(line.path).toBe("M0 10L22.5 6.7M67.5 3.3L90 0");
    expect(line.span).toBe(5);
  });

  it("skips days without a value and needs two values", () => {
    expect(sparkline(days, [null, 1, 2], 100, 20)!.dots).toHaveLength(2);
    expect(sparkline(days, [null, null, 2], 100, 20)).toBeNull();
    expect(sparkline([], [], 100, 20)).toBeNull();
  });
});
