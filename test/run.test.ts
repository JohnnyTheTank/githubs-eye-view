import { describe, expect, it } from "vitest";
import { isOutdated, type ManifestEntry } from "../collector/lib/manifest.ts";
import { canDate, heldSince, keptOnly } from "../collector/run.ts";

const now = "2026-12-11T04:00:00.000Z";
const prev = (extra: Partial<ManifestEntry>) => ({ count: 100, status: "ok", ...extra }) as ManifestEntry;

describe("holding back a collapsed result", () => {
  it("holds a result under a tenth of the usual size", () => {
    expect(heldSince(prev({}), 9, now)).toBe(now);
    expect(heldSince(prev({}), 10, now)).toBeUndefined();
  });

  it("leaves small, new and empty sources alone", () => {
    expect(heldSince(prev({ count: 19 }), 1, now)).toBeUndefined();
    expect(heldSince(undefined, 1, now)).toBeUndefined();
    expect(heldSince(prev({}), 0, now)).toBeUndefined();
  });

  it("believes the smaller result after three days", () => {
    const since = "2026-12-09T04:10:00.000Z";
    expect(heldSince(prev({ status: "held", heldSince: since }), 5, now)).toBe(since);
    expect(heldSince(prev({ status: "held", heldSince: "2026-12-08T04:10:00.000Z" }), 5, now)).toBeUndefined();
  });
});

describe("outdated upstream data", () => {
  it("starts after 30 days", () => {
    const at = Date.parse(now);
    expect(isOutdated("2026-11-12T04:00:00Z", at)).toBe(false);
    expect(isOutdated("2026-11-10T04:00:00Z", at)).toBe(true);
    expect(isOutdated(undefined, at)).toBe(false);
  });
});

describe("comparing with the previous result", () => {
  const list = (n: number) => Array.from({ length: n }, () => ({}));

  it("dates features only when neither result is a capped sample", () => {
    expect(canDate(100, list(90))).toBe(true);
    expect(canDate(9000, list(90))).toBe(false);
    // Yesterday was capped: what its sample lacks was not missing upstream.
    expect(canDate(7900, list(8000))).toBe(false);
    expect(canDate(100, undefined)).toBe(false);
  });
});

describe("a previous entry without its file", () => {
  it("keeps no count it has no data for", () => {
    const entry = prev({ updatedAt: "2026-12-10T04:00:00Z" });
    expect(keptOnly(entry, true)).toBe(entry);
    expect(keptOnly(entry, false)).toMatchObject({ count: 0, updatedAt: null });
    expect(keptOnly(undefined, false)).toBeUndefined();
  });
});
