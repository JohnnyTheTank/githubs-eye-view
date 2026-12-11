import { describe, expect, it } from "vitest";
import { parseCsv, parseNdjson, tailCsv } from "../collector/lib/csv.ts";

describe("csv helpers", () => {
  it("keeps the header and the last lines", () => {
    expect(tailCsv("a,b\n1,2\n3,4\n5,6\n", 2)).toBe("a,b\n3,4\n5,6");
  });

  it("leaves a file with only a header alone", () => {
    expect(tailCsv("a,b", 2)).toBe("a,b");
    expect(tailCsv("", 2)).toBe("");
  });

  it("parses with a byte-order mark and spaced headers", () => {
    expect(parseCsv("﻿ a ;b\n1;2\n")).toEqual([{ a: "1", b: "2" }]);
  });

  it("skips broken lines of newline-delimited JSON", () => {
    expect(parseNdjson('{"a":1}\nnot json\n\n{"a":2}')).toEqual([{ a: 1 }, { a: 2 }]);
  });
});
