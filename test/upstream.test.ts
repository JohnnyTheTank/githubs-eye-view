import { describe, expect, it, vi } from "vitest";
import { buildQuery, type GraphQL, lookupsFor, upstreamDates } from "../collector/lib/upstream.ts";

const file = (repo: string, path: string) => ({ repo, branch: "main", path });

describe("upstream dates", () => {
  it("asks about the source's own files, and the repository when something else was fetched", () => {
    const own = file("a/b", "x.json");
    expect(lookupsFor("A/B", { files: [own, file("c/d", "helper.csv")], direct: false })).toEqual([own]);
    expect(lookupsFor("a/b", { files: [own], direct: true })).toEqual([own, { repo: "a/b" }]);
    expect(lookupsFor("a/b", { files: [], direct: false })).toEqual([{ repo: "a/b" }]);
  });

  it("writes one aliased field per lookup", () => {
    const query = buildQuery([file("a/b", 'x "y".json'), { repo: "c/d" }]);
    expect(query).toContain('q0: repository(owner: "a", name: "b")');
    expect(query).toContain('history(first: 1, path: "x \\"y\\".json")');
    expect(query).toContain("q1: repository");
    expect(query).toContain("pushedAt");
  });

  const answer = (date: string) => ({ object: { history: { nodes: [{ committedDate: date }] } } });

  it("takes the newest date of what a source reads", async () => {
    const graphql: GraphQL = async () => ({
      data: { q0: answer("2026-01-01T00:00:00Z"), q1: answer("2026-02-01T00:00:00Z"), q2: null },
    });
    const dates = await upstreamDates(
      [
        { id: "two", repo: "a/b", reads: { files: [file("a/b", "1"), file("a/b", "2")], direct: false } },
        { id: "gone", repo: "c/d", reads: { files: [], direct: false } },
      ],
      graphql,
    );
    expect([...dates]).toEqual([["two", "2026-02-01T00:00:00Z"]]);
  });

  it("splits a failing query until only the bad repository is left out", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const graphql: GraphQL = async (query) => {
      if (query.includes('"bad"')) throw new Error("timeout");
      const aliases = [...query.matchAll(/(q\d+): repository/g)];
      return { data: Object.fromEntries(aliases.map(([, a]) => [a, { pushedAt: "2026-03-01T00:00:00Z" }])) };
    };
    const sources = ["ok", "bad", "fine"].map((name) => ({
      id: name,
      repo: `o/${name}`,
      reads: { files: [], direct: false },
    }));
    const dates = await upstreamDates(sources, graphql);
    expect([...dates.keys()].sort()).toEqual(["fine", "ok"]);
    vi.restoreAllMocks();
  });
});
