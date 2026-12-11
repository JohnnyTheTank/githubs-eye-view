import { readFileSync } from "node:fs";
import type { SourceContext } from "../collector/lib/define.ts";
import { HttpError } from "../collector/lib/fetch.ts";
import { Gazetteer } from "../collector/lib/gazetteer.ts";

/** A file from test/fixtures: shortened copies of real upstream files. */
export const fixture = (name: string): string => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");

let gaz: Gazetteer | undefined;

/**
 * A SourceContext that serves files from a table instead of the network. Keys are "owner/name/path" for
 * addresses built with raw(), the address itself otherwise. Anything else answers like a 404.
 */
export function fakeContext(files: Record<string, string | Uint8Array>): SourceContext {
  const bytes = async (url: string) => {
    const body = files[url];
    if (body === undefined) throw new HttpError(url, 404);
    return typeof body === "string" ? new TextEncoder().encode(body) : body;
  };
  const text = async (url: string) => new TextDecoder().decode(await bytes(url));
  gaz ??= new Gazetteer();
  return {
    raw: (repo, _branch, path) => `${repo}/${path}`,
    bytes,
    text,
    json: async (url) => JSON.parse(await text(url)),
    listDir: async () => [],
    gaz,
  };
}
