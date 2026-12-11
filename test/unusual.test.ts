import { describe, expect, it } from "vitest";
import {
  assess,
  findUnusual,
  MAX_ITEMS,
  MIN_DAYS,
  mad,
  median,
  type Summary,
  summarise,
  unusualFile,
} from "../collector/lib/unusual.ts";
import type { LayerEntry } from "../web/lib/catalogue.ts";
import { effectKey, readUnusual } from "../web/lib/unusual.ts";

const feature = (value?: unknown) => ({ properties: value === undefined ? {} : { value } });
/** `n` days with the same summary each. */
const days = (n: number, summary: Summary | ((k: number) => Summary)) =>
  Array.from({ length: n }, (_, k) => new Map([["a", typeof summary === "function" ? summary(k) : summary]]));
const today = (summary: Summary) => new Map([["a", summary]]);

describe("median and MAD", () => {
  it("takes the middle, or the mean of the two in the middle", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it("is not moved by one extreme day", () => {
    const values = [10, 11, 9, 10, 12, 10, 1000];
    expect(median(values)).toBe(10);
    expect(mad(values)).toBe(1);
  });
});

describe("summarise", () => {
  it("counts, and averages the values when at least half the features have one", () => {
    expect(summarise([feature(2), feature(4), feature()])).toEqual({ count: 3, mean: 3 });
    expect(summarise([feature(2), feature(), feature()])).toEqual({ count: 3 });
    expect(summarise([feature("x"), feature(Number.NaN)])).toEqual({ count: 2 });
    expect(summarise([])).toEqual({ count: 0 });
  });
});

describe("assess", () => {
  const usual = [100, 104, 98, 101, 99, 103, 97, 102];
  it("flags a clear outlier with its factor", () => {
    const found = assess(usual, 300);
    expect(found?.factor).toBeCloseTo(3, 1);
    expect(found?.typical).toBe(100.5);
    expect(assess(usual, 20)?.factor).toBeCloseTo(0.2, 1);
  });
  it("leaves ordinary days alone", () => {
    expect(assess(usual, 105)).toBeUndefined();
    expect(assess(usual, 130)).toBeUndefined();
  });
  it("needs a minimum of past days", () => {
    expect(assess(usual.slice(0, MIN_DAYS - 1), 300)).toBeUndefined();
    expect(assess(usual.slice(0, MIN_DAYS), 300)).toBeDefined();
  });
  it("does not flag a layer that never changes for moving by a little", () => {
    expect(assess(Array(10).fill(500), 520)).toBeUndefined();
    expect(assess(Array(10).fill(500), 1000)).toBeDefined();
  });
  it("needs a count to differ by a minimum number", () => {
    expect(assess([2, 2, 2, 2, 2, 2, 2, 2], 9)).toBeDefined();
    expect(assess([2, 2, 2, 2, 2, 2, 2, 2], 9, { minDifference: 10 })).toBeUndefined();
  });
  it("is not fooled by a noisy history: a layer that swings widely has a wide 'usual'", () => {
    expect(assess([50, 150, 60, 140, 70, 130, 55, 145], 190)).toBeUndefined();
  });
  it("has nothing to say about a median of zero or about no data today", () => {
    expect(assess([0, 0, 0, 0, 0, 0, 0, 0], 50)).toBeUndefined();
    expect(assess(usual, 0)).toBeUndefined();
  });
});

describe("findUnusual", () => {
  it("flags a layer whose count jumps", () => {
    const found = findUnusual(
      today({ count: 400 }),
      days(10, (k) => ({ count: 100 + (k % 3) })),
    );
    expect(found).toEqual([{ layer: "a", metric: "count", today: 400, typical: 101, factor: 3.96 }]);
  });
  it("flags a layer whose mean value jumps while the count does not", () => {
    const found = findUnusual(
      today({ count: 100, mean: 6 }),
      days(10, (k) => ({ count: 100 + (k % 3), mean: 2 + (k % 2) * 0.1 })),
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ metric: "value", today: 6 });
  });
  it("lists one entry per layer, the stronger signal", () => {
    const found = findUnusual(today({ count: 400, mean: 3 }), days(10, { count: 100, mean: 2 }));
    expect(found.map((f) => f.metric)).toEqual(["count"]);
  });
  it("leaves out days without data from the baseline, so a young layer is judged on what it has", () => {
    const past = [...days(5, { count: 0 }).map(() => new Map<string, Summary>()), ...days(8, { count: 100 })];
    expect(findUnusual(today({ count: 400 }), past)).toHaveLength(1);
    // Too few days with data: nothing is flagged.
    expect(findUnusual(today({ count: 400 }), [...past.slice(0, 5), ...past.slice(5, 9)])).toEqual([]);
  });
  it("flags nothing without past days, and ignores layers that have nothing today", () => {
    expect(findUnusual(today({ count: 400 }), [])).toEqual([]);
    expect(findUnusual(new Map(), days(10, { count: 100 }))).toEqual([]);
  });
  it("puts the most extreme factor first, whether more or less, and keeps the top few", () => {
    const layers = new Map<string, Summary>();
    const past: Map<string, Summary>[] = Array.from({ length: 10 }, () => new Map());
    for (let k = 0; k < MAX_ITEMS + 3; k++) {
      layers.set(`l${String(k).padStart(2, "0")}`, { count: 100 * (2 + k) });
      for (const day of past) day.set(`l${String(k).padStart(2, "0")}`, { count: 100 });
    }
    layers.set("low", { count: 5 });
    for (const day of past) day.set("low", { count: 200 });
    const found = findUnusual(layers, past);
    expect(found).toHaveLength(MAX_ITEMS);
    // 5 / 200 is a factor of 0.025, further from 1 (in either direction) than any rise here.
    expect(found[0].layer).toBe("low");
    expect(found[1].factor).toBeGreaterThan(found[2].factor);
  });
  it("writes an empty list on a site without past days", () => {
    expect(unusualFile("2026-12-11", today({ count: 10 }), [])).toEqual({ day: "2026-12-11", days: 0, items: [] });
  });
});

describe("the list in the browser", () => {
  const layer = (id: string, count = 5) => ({ id, count }) as LayerEntry;
  const item = { layer: "a", metric: "count", today: 400, typical: 100, factor: 4 };
  it("keeps the items of layers the site has with data", () => {
    const file = {
      day: "2026-12-11",
      days: 13,
      items: [item, { ...item, layer: "gone" }, { ...item, layer: "empty" }],
    };
    expect(readUnusual(file, [layer("a"), layer("empty", 0)])).toEqual({ days: 13, items: [item] });
  });
  it("hides the section for a missing, broken or empty file", () => {
    expect(readUnusual(null, [layer("a")])).toBeUndefined();
    expect(readUnusual({ days: 0, items: [] }, [layer("a")])).toBeUndefined();
    expect(readUnusual({ days: 3 }, [layer("a")])).toBeUndefined();
    expect(readUnusual({ days: 3, items: [{ ...item, factor: "x" }] }, [layer("a")])).toBeUndefined();
  });
  it("picks the text by what is unusual", () => {
    expect(effectKey({ ...item, factor: 4 } as never)).toBe("unusual.countUp");
    expect(effectKey({ ...item, factor: 0.3 } as never)).toBe("unusual.countDown");
    expect(effectKey({ ...item, metric: "value", factor: 2 } as never)).toBe("unusual.valueUp");
    expect(effectKey({ ...item, metric: "value", factor: 0.5 } as never)).toBe("unusual.valueDown");
  });
});
