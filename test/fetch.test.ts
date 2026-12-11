import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBytes, HttpError, listDir } from "../collector/lib/fetch.ts";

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

  it("fails rather than give an incomplete listing", async () => {
    const page = Array.from({ length: 1000 }, (_, i) => ({ name: `${i}`, path: `d/${i}`, size: 1, type: "file" }));
    vi.stubGlobal("fetch", async (url: string) =>
      url.includes("/git/trees/") ? answer({ tree: [], truncated: true }) : answer(page),
    );
    await expect(listDir("o/r", "main", "d")).rejects.toThrow("truncated");
  });
});

/** A response whose body comes in pieces and says nothing about its length. */
function streamed(pieces: number[]): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (const n of pieces) c.enqueue(new Uint8Array(n));
      c.close();
    },
  });
  return new Response(body, { status: 200 });
}

describe("fetchBytes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("reads a body without content-length", async () => {
    vi.stubGlobal("fetch", async () => streamed([3, 4]));
    expect((await fetchBytes("https://x.test/a")).byteLength).toBe(7);
  });

  it("stops reading once the body is over the limit", async () => {
    vi.stubGlobal("fetch", async () => streamed([6, 6, 6]));
    await expect(fetchBytes("https://x.test/a", { maxBytes: 10 })).rejects.toThrow("12 bytes, over the 10 limit");
  });

  it("does not retry a 404, and retries a 503 without waiting after the last try", async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      return new Response("no", { status: url.endsWith("missing") ? 404 : 503 });
    });
    await expect(fetchBytes("https://x.test/missing")).rejects.toBeInstanceOf(HttpError);
    expect(calls).toHaveLength(1);

    const failing = expect(fetchBytes("https://x.test/down")).rejects.toThrow("HTTP 503");
    // Backoff of 1 s and 2 s between three tries, and nothing after the third.
    await vi.advanceTimersByTimeAsync(3000);
    await failing;
    expect(calls).toHaveLength(4);
  });

  it("gives up at once when the source's signal is aborted", async () => {
    const stop = new AbortController();
    stop.abort(new Error("timed out after 240s"));
    vi.stubGlobal("fetch", async () => new Response("x"));
    await expect(fetchBytes("https://x.test/a", { signal: stop.signal })).rejects.toThrow("timed out");
  });
});
