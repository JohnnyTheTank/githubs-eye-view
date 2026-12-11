import { describe, expect, it } from "vitest";
import { type Issue, issueTitle, planIssues, summarise } from "../collector/report.ts";
import { failingSince, type Manifest, type ManifestEntry, selection } from "../collector/run.ts";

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

const issue = (id: string, state: Issue["state"], createdAt = "2026-12-08T05:00:00Z"): Issue => ({
  number: 7,
  title: issueTitle(id),
  state,
  createdAt,
});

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

describe("issues for failing sources", () => {
  it("opens one after three days", () => {
    const m = manifest(broken("old", "2026-12-07T05:00:00Z"), broken("new", "2026-12-10T05:00:00Z"));
    expect(planIssues(m, [], NOW).open.map((s) => s.id)).toEqual(["old"]);
  });

  it("does not repeat an open issue, or one closed by hand during the same failure", () => {
    const m = manifest(broken("a", "2026-12-07T05:00:00Z"));
    expect(planIssues(m, [issue("a", "OPEN")], NOW).open).toEqual([]);
    expect(planIssues(m, [issue("a", "CLOSED")], NOW).open).toEqual([]);
    expect(planIssues(m, [issue("a", "CLOSED", "2026-11-01T05:00:00Z")], NOW).open).toHaveLength(1);
  });

  it("closes issues of sources that work again or are gone", () => {
    const m = manifest(entry("works"), broken("still", "2026-12-07T05:00:00Z"));
    const issues = [issue("works", "OPEN"), issue("still", "OPEN"), issue("removed", "OPEN")];
    expect(planIssues(m, issues, NOW).close.map((i) => i.title)).toEqual([issueTitle("works"), issueTitle("removed")]);
  });
});

describe("collection runs", () => {
  it("remembers when a failure series began", () => {
    expect(failingSince(undefined, "now")).toBe("now");
    expect(failingSince(entry("a"), "now")).toBe("now");
    expect(failingSince(broken("a", "then"), "now")).toBe("then");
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
