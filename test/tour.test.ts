import { describe, expect, it } from "vitest";
import { GROUPS } from "../collector/lib/groups.ts";
import { THEMES } from "../collector/lib/themes.ts";
import { loadSources } from "../collector/run.ts";
import { LENSES } from "../web/lib/lenses.ts";
import { STEPS } from "../web/lib/tour-steps.ts";

describe("guided tour", async () => {
  const sources = await loadSources();
  // A layer is a merged group or a source of its own.
  const ids = [...GROUPS.map((g) => g.id), ...sources.map((s) => s.id)];

  it("only names lenses, themes and layers that exist", () => {
    for (const { show, title } of STEPS) {
      const params = new URLSearchParams(show);
      const lens = params.get("lens");
      if (lens) expect(Object.keys(LENSES), title).toContain(lens);
      const theme = params.get("theme");
      if (theme) expect(Object.keys(THEMES), title).toContain(theme);
      const layers = params.get("layers");
      if (layers && layers !== "all") {
        for (const id of layers.split(",")) expect(ids, title).toContain(id);
      }
    }
  });

  it("has lenses that only name layers that exist, each once", () => {
    for (const [name, { layers }] of Object.entries(LENSES)) {
      for (const id of layers) expect(ids, name).toContain(id);
      expect(new Set(layers).size, name).toBe(layers.length);
    }
  });
});
