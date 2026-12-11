import { describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import { THEMES } from "../collector/lib/themes.ts";
import { loadSources } from "../collector/run.ts";
import { STEPS } from "../web/lib/tour-steps.ts";

describe("guided tour", async () => {
  const sources = await loadSources();
  // A layer is a merged group or a source of its own.
  const ids = [...GROUPS.map((g) => g.id), ...sources.map((s) => s.id)];

  it("only names themes and layers that exist", () => {
    for (const { show, title } of STEPS) {
      const params = new URLSearchParams(show);
      const theme = params.get("theme");
      if (theme) expect(Object.keys(THEMES), title).toContain(theme);
      const layers = params.get("layers");
      if (layers && layers !== "all") {
        for (const id of layers.split(",")) expect(ids, title).toContain(id);
      }
    }
  });
});
