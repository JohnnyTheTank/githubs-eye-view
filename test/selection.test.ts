import { describe, expect, it } from "vitest";
import type { LayerEntry } from "../web/lib/catalogue.ts";
import { dayIn, hashWithSelection, onlyNewIn, readSelection, sameIds, selectionParam } from "../web/lib/selection.ts";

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
    // A theme that does not exist names nothing, so the map falls back instead of coming up empty.
    expect(read("theme=fligths")).toBeNull();
    expect(read("theme=fligths&layers=c")).toEqual(["c"]);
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

describe("a past day", () => {
  it("is read from the link when it looks like a date", () => {
    expect(dayIn(new URLSearchParams("layers=a&day=2026-12-01"))).toBe("2026-12-01");
    expect(dayIn(new URLSearchParams("day=../secret"))).toBeUndefined();
    expect(dayIn(new URLSearchParams("layers=a"))).toBeUndefined();
  });

  it("is dropped from the hash with the rest of the selection", () => {
    expect(hashWithSelection("#view=1/2/3&layers=a&day=2026-12-01", "layers=b")).toBe("#view=1/2/3&layers=b");
  });
});

describe("a lens", () => {
  // A catalogue with two layers of the OSINT lens that have data, one without, and one layer outside it.
  const lensed = [
    layer("gps-jamming", "flights"),
    layer("ukraine-war", "security"),
    layer("tor-network", "internet", 0),
    layer("bear-sightings", "wildlife"),
  ];
  const read = (q: string) => readSelection(new URLSearchParams(q), lensed);

  it("names the layers of the lens that exist", () => {
    expect(read("lens=osint")).toEqual(["gps-jamming", "ukraine-war", "tor-network"]);
    expect(read("lens=osnit")).toBeNull();
    expect(read("lens=constructor")).toBeNull();
  });

  it("is written when exactly its layers with data are on", () => {
    expect(selectionParam(new Set(["gps-jamming", "ukraine-war"]), lensed)).toBe("lens=osint");
    expect(selectionParam(new Set(["gps-jamming"]), lensed)).toBe("theme=flights");
  });

  it("is dropped from the hash with the rest of the selection", () => {
    expect(hashWithSelection("#view=1/2/3&lens=osint", "layers=a")).toBe("#view=1/2/3&layers=a");
  });
});

describe("an area", () => {
  it("on its own names every layer with data, next to a list only that list", () => {
    expect(readSelection(new URLSearchParams("area=11.3,48.2,11.6,48.3"), layers)).toEqual(["a", "b", "c", "merged"]);
    expect(readSelection(new URLSearchParams("layers=a&area=11.3,48.2,11.6,48.3"), layers)).toEqual(["a"]);
    // A broken area names nothing.
    expect(readSelection(new URLSearchParams("area=oops"), layers)).toBeNull();
  });

  it("is dropped from the hash with the rest of the selection", () => {
    expect(hashWithSelection("#view=1/2/3&layers=a&area=1,2,3,4", "layers=b")).toBe("#view=1/2/3&layers=b");
  });
});

describe("sameIds", () => {
  it("compares selections as sets", () => {
    expect(sameIds(new Set(["a", "b"]), ["b", "a"])).toBe(true);
    expect(sameIds(["a", "a", "b"], ["a", "b"])).toBe(true);
    expect(sameIds(["a"], ["a", "b"])).toBe(false);
    expect(sameIds(["a", "c"], ["a", "b"])).toBe(false);
    expect(sameIds([], [])).toBe(true);
  });
});
