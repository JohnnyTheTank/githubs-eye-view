import { describe, expect, it } from "vitest";
import {
  classifySources,
  type Finding,
  ISSUE_TITLE,
  type IssueRef,
  MAX_ROWS,
  planHealthIssue,
  readMemory,
  staleAfter,
} from "../collector/lib/health.ts";
import type { Manifest, ManifestEntry } from "../collector/lib/manifest.ts";

const NOW = Date.parse("2026-12-11T05:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000 - 1000).toISOString();

const entry = (id: string, rest: Partial<ManifestEntry> = {}): ManifestEntry => ({
  id,
  name: id,
  repo: `owner/${id}`,
  category: "nature",
  theme: "wildlife",
  description: "A test source.",
  style: "point",
  count: 1,
  status: "ok",
  updatedAt: ago(0),
  checkedAt: ago(0),
  upstreamAt: ago(1),
  ...rest,
});

const manifest = (...sources: ManifestEntry[]): Manifest => ({ generatedAt: ago(0), sources });
const classify = (...sources: ManifestEntry[]) => classifySources(manifest(...sources), NOW);

describe("classifier: failing", () => {
  it("flags an error after three days, not before", () => {
    const err = (id: string, days: number) =>
      entry(id, { status: "error", error: "HTTP 404", failingSince: ago(days) });
    expect(classify(err("two", 2), err("three", 3)).map((f) => f.id)).toEqual(["three"]);
    expect(classify(err("three", 3))[0]).toMatchObject({ kind: "failing", days: 3, detail: "HTTP 404" });
  });

  it("keeps the error on one line, without backticks", () => {
    const f = classify(entry("a", { status: "error", error: "bad ``` token\n@x", failingSince: ago(5) }));
    expect(f[0].detail).toBe("bad ' token @x");
  });

  it("ignores an error without a start date", () => {
    expect(classify(entry("a", { status: "error", error: "x" }))).toEqual([]);
  });
});

describe("classifier: empty", () => {
  it("flags a source that has been empty for a week", () => {
    const empty = (days: number, rest: Partial<ManifestEntry> = {}) =>
      entry("a", { status: "empty", emptySince: ago(days), ...rest });
    expect(classify(empty(6))).toEqual([]);
    expect(classify(empty(7, { updatedAt: "2026-11-01T00:00:00Z" }))[0]).toMatchObject({
      kind: "empty",
      days: 7,
      detail: "last data 2026-11-01",
    });
    expect(classify(empty(9, { updatedAt: null }))[0].detail).toBe("never had data");
  });

  it("waits for a start date that older manifests do not have", () => {
    expect(classify(entry("a", { status: "empty" }))).toEqual([]);
  });
});

describe("classifier: stale", () => {
  it("uses 30 days when the source does not say how often it changes", () => {
    expect(classify(entry("a", { upstreamAt: ago(29) }))).toEqual([]);
    expect(classify(entry("a", { upstreamAt: ago(30) }))[0]).toMatchObject({ kind: "stale", days: 30 });
  });

  it("follows the cadence", () => {
    expect(staleAfter("daily")).toBe(7);
    expect(classify(entry("d", { cadence: "daily", upstreamAt: ago(8) })).map((f) => f.id)).toEqual(["d"]);
    expect(classify(entry("w", { cadence: "weekly", upstreamAt: ago(20) }))).toEqual([]);
    expect(classify(entry("w", { cadence: "weekly", upstreamAt: ago(21) })).map((f) => f.id)).toEqual(["w"]);
    expect(classify(entry("m", { cadence: "monthly", upstreamAt: ago(74) }))).toEqual([]);
    expect(classify(entry("y", { cadence: "yearly", upstreamAt: ago(399) }))).toEqual([]);
    expect(classify(entry("y", { cadence: "yearly", upstreamAt: ago(401) })).map((f) => f.id)).toEqual(["y"]);
  });

  it("never flags a static reference list, but still its failures", () => {
    expect(classify(entry("s", { cadence: "static", upstreamAt: ago(2000) }))).toEqual([]);
    const broken = entry("s", { cadence: "static", status: "error", failingSince: ago(4), upstreamAt: ago(2000) });
    expect(classify(broken)[0].kind).toBe("failing");
  });

  it("does not guess when the upstream date is unknown", () => {
    expect(classify(entry("a", { upstreamAt: null }), entry("b", { upstreamAt: undefined }))).toEqual([]);
  });
});

describe("classifier: order", () => {
  it("reports one finding per source, the worst problem first", () => {
    const found = classify(
      entry("stale-old", { upstreamAt: ago(200) }),
      entry("stale-new", { upstreamAt: ago(40) }),
      entry("both", { status: "error", failingSince: ago(5), upstreamAt: ago(100) }),
      entry("empty", { status: "empty", emptySince: ago(8) }),
    );
    expect(found.map((f) => `${f.id}:${f.kind}`)).toEqual([
      "both:failing",
      "empty:empty",
      "stale-old:stale",
      "stale-new:stale",
    ]);
  });
});

const finding = (id: string, rest: Partial<Finding> = {}): Finding => ({
  id,
  name: id,
  repo: `owner/${id}`,
  kind: "failing",
  since: ago(5),
  days: 5,
  detail: "HTTP 404",
  ...rest,
});

const issue = (number: number, state: IssueRef["state"], body: string): IssueRef => ({
  number,
  state,
  title: ISSUE_TITLE,
  body,
});

const bodyOf = (action: ReturnType<typeof planHealthIssue>) => {
  if (!("body" in action)) throw new Error(`no body in ${action.kind}`);
  return action.body;
};

describe("tracking issue", () => {
  it("does nothing while everything is healthy", () => {
    expect(planHealthIssue([], [], NOW)).toEqual({ kind: "none" });
  });

  it("opens one issue with a table and a memory of what it lists", () => {
    const action = planHealthIssue([finding("a"), finding("b", { kind: "stale", detail: "x | y" })], [], NOW);
    expect(action.kind).toBe("create");
    const body = bodyOf(action);
    expect(body).toContain("### Failing");
    expect(body).toContain("### Stale");
    expect(body).toContain("| ☐ | `a` | [owner/a](https://github.com/owner/a) |");
    expect(body).toContain("x \\| y");
    expect(readMemory(body).listed).toEqual(["a", "b"]);
  });

  it("updates the open issue, and leaves it alone when nothing changed", () => {
    const first = bodyOf(planHealthIssue([finding("a")], [], NOW));
    const same = planHealthIssue([finding("a")], [issue(3, "OPEN", first)], NOW);
    expect(same).toEqual({ kind: "none" });
    const more = planHealthIssue([finding("a"), finding("b")], [issue(3, "OPEN", first)], NOW);
    expect(more).toMatchObject({ kind: "update", number: 3 });
  });

  it("ticks off what recovered and keeps it for two weeks", () => {
    const first = bodyOf(planHealthIssue([finding("a"), finding("b")], [], NOW - 3 * 86_400_000));
    const action = planHealthIssue([finding("b")], [issue(3, "OPEN", first)], NOW);
    expect(action.kind).toBe("update");
    expect(bodyOf(action)).toContain("- ☑ `a`: 2026-12-11");
    const later = planHealthIssue(
      [finding("b"), finding("c")],
      [issue(3, "OPEN", bodyOf(action))],
      NOW + 15 * 86_400_000,
    );
    expect(bodyOf(later)).not.toContain("`a`: ");
  });

  it("closes the issue when nothing needs attention any more", () => {
    const first = bodyOf(planHealthIssue([finding("a")], [], NOW));
    const action = planHealthIssue([], [issue(3, "OPEN", first)], NOW);
    expect(action).toMatchObject({ kind: "close", number: 3 });
    expect(bodyOf(action)).toContain("- ☑ `a`");
    expect(readMemory(bodyOf(action)).listed).toEqual([]);
  });

  it("stays closed when someone closed it and nothing is new", () => {
    const body = bodyOf(planHealthIssue([finding("a"), finding("b")], [], NOW));
    expect(planHealthIssue([finding("a")], [issue(3, "CLOSED", body)], NOW)).toEqual({ kind: "none" });
    expect(planHealthIssue([finding("a"), finding("b")], [issue(3, "CLOSED", body)], NOW)).toEqual({ kind: "none" });
  });

  it("reopens the same issue for a new source, instead of opening a second", () => {
    const body = bodyOf(planHealthIssue([finding("a")], [], NOW));
    const action = planHealthIssue([finding("a"), finding("c")], [issue(3, "CLOSED", body)], NOW);
    expect(action).toMatchObject({ kind: "reopen", number: 3 });
    const closedByUs = bodyOf(planHealthIssue([], [issue(3, "OPEN", body)], NOW));
    expect(planHealthIssue([finding("a")], [issue(3, "CLOSED", closedByUs)], NOW)).toMatchObject({
      kind: "reopen",
      number: 3,
    });
  });

  it("ignores other issues, even with the same label", () => {
    const other = { ...issue(9, "OPEN", "x"), title: "Something else" };
    expect(planHealthIssue([finding("a")], [other], NOW).kind).toBe("create");
  });

  it("stays below the size limit of an issue in a total outage", () => {
    const all = Array.from({ length: 600 }, (_, i) => finding(`source-${i}`, { detail: "x".repeat(300) }));
    const body = bodyOf(planHealthIssue(all, [], NOW));
    expect(body.length).toBeLessThan(65_536);
    expect(body).toContain(`… and ${600 - MAX_ROWS} more`);
    expect(readMemory(body).listed).toHaveLength(MAX_ROWS);
  });

  it("survives a body that someone edited", () => {
    expect(readMemory("no marker")).toEqual({ listed: [], recovered: {} });
    expect(readMemory("<!-- source-health: {oops} -->")).toEqual({ listed: [], recovered: {} });
  });
});
