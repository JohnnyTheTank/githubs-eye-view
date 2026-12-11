import { describe, expect, it } from "vitest";
import {
  BUCKETS,
  bucketOf,
  buildIndex,
  fold,
  keyOf,
  MAX_SAME_TITLE,
  MAX_TITLE,
  queryFile,
  queryWords,
  rank,
  type ShardFile,
  wordsOf,
} from "../web/lib/search.ts";

/** Every entry of every file, to look up what the index holds. */
const entries = (files: Map<number, ShardFile>) =>
  [...files.values()].flatMap((f) =>
    Object.entries(f).flatMap(([layer, list]) => list.map(([i, title]) => ({ layer, i, title }))),
  );

describe("folding", () => {
  it("drops case and accents, and spells special letters out", () => {
    expect(fold("Zürich")).toBe("zurich");
    expect(fold("Łódź – Škoda")).toBe("lodz – skoda");
    expect(fold("Straße")).toBe("strasse");
    expect(fold("İstanbul")).toBe("istanbul");
  });

  it("splits words at anything that is not a letter or digit, in any script", () => {
    expect(wordsOf(fold("BLK 142A, PASIR-RIS (Vienna)"))).toEqual(["blk", "142a", "pasir", "ris", "vienna"]);
    expect(wordsOf(fold("健德门 (Beijing Subway)"))).toEqual(["健德门", "beijing", "subway"]);
  });
});

describe("the index", () => {
  const rows = [
    ["Rotterdam The Hague Airport", "Port of Rotterdam", "Hamburg"],
    ["Rotterdam VOR-DME", "Zürich"],
  ];
  const layers = rows.map((titles, k) => ({ id: `layer-${k}`, titles }));

  it("files every title under each of its words, once per file", () => {
    const { files, index } = buildIndex(layers);
    expect(index.n).toBe(5);
    for (const title of rows.flat()) {
      const holding = [...files.values()].filter((f) => Object.values(f).some((l) => l.some(([, t]) => t === title)));
      const words = wordsOf(fold(title)).length;
      expect(holding.length, title).toBeGreaterThan(0);
      expect(holding.length, title).toBeLessThanOrEqual(words);
      for (const f of holding)
        expect(
          Object.values(f)
            .flat()
            .filter(([, t]) => t === title),
        ).toHaveLength(1);
    }
    expect(files.size).toBeLessThanOrEqual(BUCKETS);
  });

  it("keeps the feature index of each title, in the layer's own order", () => {
    const { files } = buildIndex([{ id: "a", titles: [undefined, "Hamburg", 12, "Oslo"] }]);
    expect(
      entries(files)
        .map((e) => [e.title, e.i])
        .sort(),
    ).toEqual([
      ["Hamburg", 1],
      ["Oslo", 3],
    ]);
  });

  it("leaves out what is not a name: no title, one-letter words, numbers of two digits", () => {
    const { files, index } = buildIndex([{ id: "a", titles: ["", "  ", "a", "12", "7 x", { title: "x" }, null] }]);
    expect(index.n).toBe(0);
    expect(files.size).toBe(0);
  });

  it("cuts long titles and keeps a repeated title only a few times", () => {
    const long = "word ".repeat(40);
    const { files } = buildIndex([{ id: "a", titles: [long, ...Array(10).fill("Rat sighting")] }]);
    const all = entries(files);
    expect(all.find((e) => e.i === 0)?.title.length).toBeLessThanOrEqual(MAX_TITLE);
    expect(new Set(all.filter((e) => e.title === "Rat sighting").map((e) => e.i)).size).toBe(MAX_SAME_TITLE);
  });

  it("does not file the words that most titles of a big layer share: they name the layer", () => {
    const titles = Array.from({ length: 100 }, (_, i) => `Sidewalk shed in Borough${i} street${i}x`);
    const { files } = buildIndex([{ id: "a", titles }]);
    const found = (q: string) => {
      const n = queryFile(q, new Set());
      return n === undefined ? [] : rank(files.get(n) ?? {}, q).things;
    };
    // "sidewalk" is in every title, so it files none of them; the names do.
    expect(found("borough77")).toHaveLength(1);
    expect(found("sidewalk")).toHaveLength(0);
  });

  it("keeps a title that is nothing but common words findable", () => {
    const titles = Array.from({ length: 80 }, () => "Rat sighting");
    const { files } = buildIndex([{ id: "a", titles }]);
    const n = queryFile("rat sighting", new Set())!;
    expect(rank(files.get(n) ?? {}, "rat sighting").things.length).toBeGreaterThan(0);
  });

  it("splits a crowded two-letter start by a third letter", () => {
    const titles = Array.from({ length: 800 }, (_, i) => `Cat${i % 4 === 0 ? "ch" : "al"}${i}x`);
    const { index } = buildIndex([{ id: "a", titles }]);
    expect(index.split).toContain("ca");
    const split = new Set(index.split);
    expect(keyOf("cat", split)).toBe("cat");
    expect(keyOf("ca", split)).toBeUndefined();
    expect(keyOf("zo", split)).toBe("zo");
    expect(keyOf("z", split)).toBeUndefined();
  });

  it("sends the build and the page to the same file", () => {
    const { files } = buildIndex(layers);
    for (const q of ["rotterdam", "hague", "zurich", "hamburg"]) {
      const n = queryFile(q, new Set())!;
      expect(rank(files.get(n) ?? {}, q).total, q).toBeGreaterThan(0);
    }
    expect(bucketOf("ab")).toBe(bucketOf("ab"));
    expect(bucketOf("ab")).toBeLessThan(BUCKETS);
  });
});

describe("queries", () => {
  it("uses the longest word to pick the file, and wants two letters at least", () => {
    expect(queryWords("port of rotterdam")).toEqual(["rotterdam", "port", "of"]);
    expect(queryFile("a", new Set())).toBeUndefined();
    expect(queryFile("  ", new Set())).toBeUndefined();
    expect(queryFile("Zürich", new Set())).toBe(queryFile("zurich", new Set()));
  });
});

describe("ranking", () => {
  const shard: ShardFile = {
    ports: [
      [0, "Port of Rotterdam"],
      [1, "Rotterdam"],
      [2, "Rotterdam Airport"],
      [3, "New Rotterdam Tower"],
      [4, "Petrotterdamm"],
    ],
    air: [[0, "Rotterdam The Hague Airport"]],
  };
  const titles = (q: string, opts = {}) => rank(shard, q, opts).things.map((x) => x.title);

  it("puts the whole title first, then titles that start with the query, then word starts, then the rest", () => {
    expect(titles("rotterdam")).toEqual([
      "Rotterdam",
      "Rotterdam Airport",
      "Rotterdam The Hague Airport",
      "Port of Rotterdam",
      "New Rotterdam Tower",
      "Petrotterdamm",
    ]);
  });

  it("matches every word of the query, in any order, as the start of a word", () => {
    expect(titles("airport rot")).toEqual(["Rotterdam Airport", "Rotterdam The Hague Airport"]);
    expect(titles("rotterdam zzz")).toEqual([]);
  });

  it("ignores case, accents and punctuation in the query", () => {
    expect(titles("ROTTERDAM!")[0]).toBe("Rotterdam");
    expect(rank({ a: [[0, "Zürich Flughafen"]] }, "zurich").things).toHaveLength(1);
    expect(rank({ a: [[0, "Zurich"]] }, "zürich").things).toHaveLength(1);
  });

  it("ranks shorter titles before longer ones of the same kind, and says how many matched", () => {
    const { things, total } = rank(shard, "rotterdam", { limit: 2 });
    expect(things.map((x) => x.title)).toEqual(["Rotterdam", "Rotterdam Airport"]);
    expect(total).toBe(6);
  });

  it("lets one layer take only so many places before the others get theirs", () => {
    const crowd: ShardFile = {
      big: Array.from({ length: 20 }, (_, i): [number, string] => [i, `Station ${String.fromCharCode(97 + i)}`]),
      small: [[0, "Station zulu long name"]],
    };
    const first = rank(crowd, "station", { limit: 6, perLayer: 3 }).things;
    expect(first.filter((x) => x.layer === "big")).toHaveLength(3 + 2);
    expect(first.some((x) => x.layer === "small")).toBe(true);
    // Places left over are filled from the layer that had more.
    expect(rank(crowd, "station", { limit: 10, perLayer: 3 }).things).toHaveLength(10);
  });

  it("answers nothing to a query that is too short", () => {
    expect(rank(shard, "r")).toEqual({ things: [], total: 0 });
    expect(rank(shard, "  ")).toEqual({ things: [], total: 0 });
  });

  it("returns where each thing is: layer and index", () => {
    expect(rank(shard, "rotterdam airport").things[0]).toEqual({
      layer: "ports",
      index: 2,
      title: "Rotterdam Airport",
    });
  });
});
