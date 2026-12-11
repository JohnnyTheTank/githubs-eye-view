import type { FetchOpts } from "./define.ts";

const UA = "githubs-eye-view-collector (+https://github.com/JohnnyTheTank/githubs-eye-view)";

export function rawUrl(repo: string, branch: string, path: string): string {
  const p = path.split("/").map(encodeURIComponent).join("/");
  return `https://raw.githubusercontent.com/${repo}/${branch}/${p}`;
}

async function fetchWithRetry(url: string, opts: FetchOpts = {}, attempts = 3): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, ...opts.headers },
        signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
      });
      if (res.ok) return res;
      // 4xx other than 429 will not get better on retry.
      if (res.status !== 429 && res.status < 500) throw new HttpError(url, res.status);
      lastErr = new HttpError(url, res.status);
    } catch (e) {
      if (e instanceof HttpError && e.status !== 429 && e.status < 500) throw e;
      lastErr = e;
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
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
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > max) throw new Error(`${url} is ${len} bytes, over the ${max} limit`);
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > max) throw new Error(`${url} is ${buf.byteLength} bytes, over the ${max} limit`);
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
): Promise<{ name: string; path: string; size: number }[]> {
  const url = `https://api.github.com/repos/${repo}/contents/${dir.replace(/^\/|\/$/g, "")}?ref=${branch}`;
  const items = await fetchJson<{ name: string; path: string; size: number; type: string }[]>(url, {
    headers: githubHeaders(),
  });
  // The contents API stops at 1000 entries without saying so, which would cut off the newest dated files.
  const files =
    items.length < CONTENTS_LIMIT
      ? items.filter((i) => i.type === "file").map(({ name, path, size }) => ({ name, path, size }))
      : await listTree(repo, branch, dir);
  return files.sort((a, b) => a.name.localeCompare(b.name));
}

const CONTENTS_LIMIT = 1000;

/** The same listing through the trees API, which has no such limit for one folder. */
async function listTree(repo: string, branch: string, dir: string) {
  const folder = dir.replace(/^\/|\/$/g, "");
  const url = `https://api.github.com/repos/${repo}/git/trees/${branch}:${folder}`;
  const { tree } = await fetchJson<{ tree: { path: string; type: string; size?: number }[] }>(url, {
    headers: githubHeaders(),
  });
  return tree
    .filter((i) => i.type === "blob")
    .map((i) => ({ name: i.path, path: folder ? `${folder}/${i.path}` : i.path, size: i.size ?? 0 }));
}
