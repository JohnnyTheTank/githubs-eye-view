import { describe, expect, it } from "vitest";
import { isOutdated, type ManifestEntry } from "../collector/lib/manifest.ts";
import { heldSince } from "../collector/run.ts";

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
