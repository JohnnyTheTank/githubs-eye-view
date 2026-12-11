import { describe, expect, it } from "vitest";
import { THEMES } from "../collector/lib/themes.ts";
import { loadSources } from "../collector/run.ts";

describe("source definitions", async () => {
  const sources = await loadSources();

  it("has more than 100 sources", () => {
    expect(sources.length).toBeGreaterThanOrEqual(100);
  });

  it.each(sources.map((s) => [s.id, s] as const))("%s is well-formed", (_id, s) => {
    expect(s.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(s.repo).toMatch(/^[\w.-]+\/[\w.-]+$/);
    expect(["nature", "transport", "infrastructure", "society"]).toContain(s.category);
    expect(Object.keys(THEMES)).toContain(s.theme);
    expect(s.name.length).toBeGreaterThan(2);
    expect(s.description.length).toBeGreaterThan(10);
    if (s.color) expect(s.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    if (s.style) expect(["point", "heat", "line", "fill"]).toContain(s.style);
  });
});
