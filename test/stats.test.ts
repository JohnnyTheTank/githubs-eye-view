import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import { fillBlock, projectStats, renderReadme, roundDown } from "../collector/lib/stats.ts";
import { loadSources } from "../collector/run.ts";

describe("project numbers", async () => {
  const sources = await loadSources();
  const stats = projectStats(sources, GROUPS);

  it("counts merged groups as one layer", () => {
    expect(stats.datasets).toBe(sources.length);
    expect(stats.layers).toBeLessThan(stats.datasets);
    expect(stats.themes.reduce((a, t) => a + t.layers, 0)).toBe(stats.layers);
  });

  it("rounds down", () => {
    expect(roundDown(484)).toBe("480+");
  });

  it("replaces only what stands between the markers", () => {
    expect(fillBlock("a <!-- x:start -->old<!-- x:end --> b", "x", "new")).toBe(
      "a <!-- x:start -->\nnew\n<!-- x:end --> b",
    );
    expect(() => fillBlock("no markers", "x", "new")).toThrow();
  });

  it("matches the README (run `npm run docs:sources`)", () => {
    const readme = readFileSync("README.md", "utf8");
    expect(renderReadme(readme, stats)).toBe(readme);
  });
});
