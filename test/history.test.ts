import { describe, expect, it } from "vitest";
import { archiveUrl, collectedOn, pastDays } from "../collector/lib/history.ts";

describe("daily archives", () => {
  it("lists the days before the current data, oldest first, across a new year", () => {
    expect(pastDays("2027-01-02T05:10:00Z", 3)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
  });

  it("covers two weeks together with today", () => {
    expect(pastDays("2026-12-14T05:00:00Z")).toHaveLength(13);
  });

  it("knows whether the data is from today, by the day in UTC", () => {
    const collected = "2026-12-12T20:30:00.768Z";
    expect(collectedOn(collected, new Date("2026-12-12T23:59:59Z"))).toBe(true);
    expect(collectedOn(collected, new Date("2026-12-13T00:00:00Z"))).toBe(false);
    // 00:30 on the 13th in Berlin is still the 12th.
    expect(collectedOn(collected, new Date("2026-12-13T00:30:00+01:00"))).toBe(true);
  });

  it("finds each day in the release of its year", () => {
    expect(archiveUrl("me/repo", "2026-12-31")).toBe(
      "https://github.com/me/repo/releases/download/archive-2026/data-2026-12-31.tar.gz",
    );
  });
});
