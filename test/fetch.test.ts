import { afterEach, describe, expect, it, vi } from "vitest";
import { listDir } from "../collector/lib/fetch.ts";

const answer = (body: unknown) => new Response(JSON.stringify(body));

describe("listDir", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("lists files sorted by name", async () => {
    vi.stubGlobal("fetch", async () =>
      answer([
        { name: "b.json", path: "d/b.json", size: 2, type: "file" },
        { name: "sub", path: "d/sub", size: 0, type: "dir" },
        { name: "a.json", path: "d/a.json", size: 1, type: "file" },
      ]),
    );
    expect((await listDir("o/r", "main", "d")).map((f) => f.name)).toEqual(["a.json", "b.json"]);
  });

  it("asks the trees API when the folder fills the contents API's limit", async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({ name: `${i}`, path: `d/${i}`, size: 1, type: "file" }));
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("/git/trees/main:d")
        ? answer({ tree: [...page.map((p) => ({ path: p.name, type: "blob", size: 1 })), { path: "z", type: "blob" }] })
        : answer(page),
    );
    const files = await listDir("o/r", "main", "d/");
    expect(files).toHaveLength(1001);
    expect(files.at(-1)).toEqual({ name: "z", path: "d/z", size: 0 });
  });
});
