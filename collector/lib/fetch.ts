import type { FetchOpts } from "./define.ts";

const UA = "githubs-eye-view-collector (+https://github.com/JohnnyTheTank/githubs-eye-view)";

export function rawUrl(repo: string, branch: string, path: string): string {
  const p = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${repo}/${branch}/${p}`;
}

async function fetchWithRetry(url: string, opts: FetchOpts = {}, attempts = 3): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1000 * 2 ** (i - 1)));
    // A source that ran out of time stops here instead of downloading on in the background.
    opts.signal?.throwIfAborted();
    try {
      const timeout = AbortSignal.timeout(opts.timeoutMs ?? 60_000);
      const res = await fetch(url, {
        headers: { "user-agent": UA, ...opts.headers },
        signal: opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout,
      });
      if (res.ok) return res;
      // Frees the connection of a failed response.
      await res.body?.cancel();
      // 4xx other than 429 will not get better on retry.
      if (res.status !== 429 && res.status < 500) throw new HttpError(url, res.status);
      lastErr = new HttpError(url, res.status);
    } catch (e) {
      if (e instanceof HttpError && e.status !== 429 && e.status < 500) throw e;
      if (opts.signal?.aborted) throw opts.signal.reason;
      lastErr = e;
    }
  }
  throw lastErr;
}

export class HttpError extends Error {
  constructor(
    public url: string,
    public status: number,
  ) {
    super(`HTTP ${status} for ${url}`);
  }
}

export async function fetchBytes(url: string, opts: FetchOpts = {}): Promise<Uint8Array> {
  const res = await fetchWithRetry(url, opts);
  const max = opts.maxBytes ?? 80 * 1024 * 1024;
  const tooBig = (n: number) => new Error(`${url} is ${n} bytes, over the ${max} limit`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > max) {
    await res.body?.cancel();
    throw tooBig(len);
  }
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  // Read piece by piece: a response without content-length must not fill the memory before it is measured.
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of res.body) {
    size += part.byteLength;
    if (size > max) {
      await res.body.cancel().catch(() => {});
      throw tooBig(size);
    }
    parts.push(part);
  }
  const buf = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    buf.set(part, at);
    at += part.byteLength;
  }
  return buf;
}

export async function fetchText(url: string, opts: FetchOpts = {}): Promise<string> {
  return new TextDecoder().decode(await fetchBytes(url, opts));
}

export async function fetchJson<T = any>(url: string, opts: FetchOpts = {}): Promise<T> {
  const text = await fetchText(url, opts);
  // Some files start with a UTF-8 BOM.
  return JSON.parse(text.replace(/^﻿/, "")) as T;
}

function githubHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  return {
    accept: "application/vnd.github+json",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
}

export async function listDir(
  repo: string,
  branch: string,
  dir: string,
  opts: Pick<FetchOpts, "signal"> = {},
): Promise<{ name: string; path: string; size: number }[]> {
  const url = `https://api.github.com/repos/${repo}/contents/${dir.replace(/^\/|\/$/g, "")}?ref=${branch}`;
  const items = await fetchJson<{ name: string; path: string; size: number; type: string }[]>(url, {
    headers: githubHeaders(),
    signal: opts.signal,
  });
  // The contents API stops at 1000 entries without saying so, which would cut off the newest dated files.
  const files =
    items.length < CONTENTS_LIMIT
      ? items.filter((i) => i.type === "file").map(({ name, path, size }) => ({ name, path, size }))
      : await listTree(repo, branch, dir, opts.signal);
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

const CONTENTS_LIMIT = 1000;

/** The same listing through the trees API, which has no such limit for one folder. */
async function listTree(repo: string, branch: string, dir: string, signal?: AbortSignal) {
  const folder = dir.replace(/^\/|\/$/g, "");
  const url = `https://api.github.com/repos/${repo}/git/trees/${branch}:${folder}`;
  const { tree, truncated } = await fetchJson<{
    tree: { path: string; type: string; size?: number }[];
    truncated?: boolean;
  }>(url, { headers: githubHeaders(), signal });
  // Past 100,000 entries even the trees API gives only part: better an error than an old "newest" file.
  if (truncated) throw new Error(`the listing of ${repo}/${folder} is truncated`);
  return tree
    .filter((i) => i.type === "blob")
    .map((i) => ({ name: i.path, path: folder ? `${folder}/${i.path}` : i.path, size: i.size ?? 0 }));
}
