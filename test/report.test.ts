import { describe, expect, it } from "vitest";
import { summarise } from "../collector/report.ts";
import { emptySince, failingSince, type Manifest, type ManifestEntry, selection } from "../collector/run.ts";

const NOW = Date.parse("2026-12-11T05:00:00Z");

const entry = (id: string, rest: Partial<ManifestEntry> = {}): ManifestEntry => ({
  id,
  name: id,
  repo: "owner/repo",
  category: "nature",
  theme: "wildlife",
  description: "A test source.",
  style: "point",
  count: 1,
  status: "ok",
  updatedAt: "2026-12-01T05:00:00Z",
  checkedAt: "2026-12-11T05:00:00Z",
  ...rest,
});

const broken = (id: string, since: string) => entry(id, { status: "error", error: "HTTP 404", failingSince: since });

const manifest = (...sources: ManifestEntry[]): Manifest => ({ generatedAt: "2026-12-11T05:00:00Z", sources });

describe("run summary", () => {
  it("lists failed and empty sources with the length of the failure", () => {
    const text = summarise(
      manifest(entry("a"), broken("b", "2026-12-07T05:00:00Z"), entry("c", { status: "empty" })),
      NOW,
    );
    expect(text).toContain("1 of 3 sources delivered data, 1 failed, 0 were held back, 1 were empty.");
    expect(text).toContain("| b | owner/repo | 4 | `HTTP 404` |");
    expect(text).toContain("- c (owner/repo)");
  });

  it("keeps quoted upstream text inside its code span", () => {
    const text = summarise(manifest(entry("a", { status: "error", error: "bad ``` token\n@someone | x" })), NOW);
    expect(text).toContain("`bad ' token @someone \\| x`");
  });
});

describe("health section", () => {
  it("lists what needs attention, worst first, with the kind of problem", () => {
    const text = summarise(
      manifest(
        entry("fine"),
        entry("quiet", { upstreamAt: "2026-10-01T05:00:00Z" }),
        broken("b", "2026-12-07T05:00:00Z"),
        broken("fresh", "2026-12-10T05:00:00Z"),
      ),
      NOW,
    );
    expect(text).toContain("2 need attention");
    expect(text).toContain("| b | failing | owner/repo | 2026-12-07 | 4 | HTTP 404 |");
    expect(text).toContain("| quiet | stale | owner/repo | 2026-10-01 | 71 |");
    expect(text.indexOf("| b | failing")).toBeLessThan(text.indexOf("| quiet | stale"));
    expect(text).not.toContain("| fresh | failing");
  });
});

describe("collection runs", () => {
  it("remembers when a failure series began", () => {
    expect(failingSince(undefined, "now")).toBe("now");
    expect(failingSince(entry("a"), "now")).toBe("now");
    expect(failingSince(broken("a", "then"), "now")).toBe("then");
  });

  it("remembers when a series of empty runs began", () => {
    const empty = (rest: Partial<ManifestEntry> = {}) => entry("a", { status: "empty", ...rest });
    expect(emptySince(undefined, "now")).toBe("now");
    expect(emptySince(entry("a"), "now")).toBe("now");
    expect(emptySince(empty({ emptySince: "then" }), "now")).toBe("then");
    expect(emptySince(empty({ checkedAt: "yesterday" }), "now")).toBe("yesterday");
  });

  it("selects the sources of a partial run", () => {
    const all = ["a", "b", "c"];
    const known = new Set(["a", "b"]);
    expect(selection([], all, known)).toBeUndefined();
    expect(selection(["--only", "a,b"], all, known)).toEqual(new Set(["a", "b"]));
    expect(selection(["--only", "", "--new"], all, known)).toEqual(new Set(["c"]));
    expect(selection(["--only", "a", "--new"], all, known)).toEqual(new Set(["a", "c"]));
  });
});
