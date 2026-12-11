import { describe, expect, it } from "vitest";
import type { LayerEntry } from "../web/lib/catalogue.ts";
import { hashWithSelection, onlyNewIn, readSelection, selectionParam } from "../web/lib/selection.ts";

const layer = (id: string, theme: string, count = 1, sources = [id]): LayerEntry =>
  ({ id, theme, count, sources: sources.map((x) => ({ id: x })) }) as unknown as LayerEntry;

const layers = [
  layer("a", "flights"),
  layer("b", "flights"),
  layer("c", "ships"),
  layer("d", "ships", 0),
  layer("merged", "culture", 1, ["old-x", "old-y"]),
];

describe("selection in the URL", () => {
  it("names everything, one theme or the list, and 'none' for an empty map", () => {
    expect(selectionParam(new Set(["a", "b", "c", "merged"]), layers)).toBe("layers=all");
    expect(selectionParam(new Set(["a", "b"]), layers)).toBe("theme=flights");
    // A theme counts as complete without its layers that have no data.
    expect(selectionParam(new Set(["c"]), layers)).toBe("theme=ships");
    expect(selectionParam(new Set(["c", "a"]), layers)).toBe("layers=a,c");
    expect(selectionParam(new Set(), layers)).toBe("layers=none");
  });

  it("reads what it writes, and old source ids of merged layers", () => {
    const read = (q: string) => readSelection(new URLSearchParams(q), layers);
    expect(read("view=2/1/1")).toBeNull();
    expect(read("theme=flights")).toEqual(["a", "b"]);
    expect(read("layers=a,c")).toEqual(["a", "c"]);
    expect(read("layers=none")).toEqual([]);
    expect(read("layers")).toEqual([]);
    expect(read("layers=old-x,old-y,a")).toEqual(["merged", "a"]);
  });

  it("keeps the camera and replaces only the selection", () => {
    expect(hashWithSelection("#view=3.37/50.49/-83.63", "theme=ships")).toBe("#view=3.37/50.49/-83.63&theme=ships");
    expect(hashWithSelection("#view=1/2/3&layers=a,b", "theme=ships")).toBe("#view=1/2/3&theme=ships");
    expect(hashWithSelection("#theme=ships&view=1/2/3", "layers=a")).toBe("#view=1/2/3&layers=a");
    expect(hashWithSelection("", "layers=none")).toBe("#layers=none");
  });
});

describe("only what is new", () => {
  const withNew = [{ ...layer("a", "flights"), fresh: 2 }, layer("b", "flights"), { ...layer("c", "ships"), fresh: 1 }];

  it("is just `new=1` when every layer with something new is on", () => {
    expect(selectionParam(new Set(["a", "c"]), withNew, true)).toBe("new=1");
    expect(selectionParam(new Set(["a"]), withNew, true)).toBe("layers=a&new=1");
  });

  it("is read back from the link", () => {
    expect(readSelection(new URLSearchParams("new=1"), withNew)).toEqual(["a", "c"]);
    expect(readSelection(new URLSearchParams("theme=flights&new=1"), withNew)).toEqual(["a", "b"]);
    expect(onlyNewIn(new URLSearchParams("theme=flights&new=1"))).toBe(true);
    expect(onlyNewIn(new URLSearchParams("theme=flights"))).toBe(false);
  });

  it("is dropped from the hash with the rest of the selection", () => {
    expect(hashWithSelection("#view=1/2/3&layers=a&new=1", "theme=ships")).toBe("#view=1/2/3&theme=ships");
  });
});
