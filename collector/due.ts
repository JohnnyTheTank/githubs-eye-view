/**
 * Says whether today's collection is still to be done, as a line for $GITHUB_OUTPUT: "due=true" or "due=false". The
 * daily workflow has several start times; the first one that runs collects, the others stop here (ADR 0054).
 *
 *   npm run --silent due
 */
import { fetchJson } from "./lib/fetch.ts";
import { collectedOn } from "./lib/history.ts";
import type { Manifest } from "./lib/manifest.ts";

const SITE = (process.env.SITE_URL ?? "https://johnnythetank.github.io/githubs-eye-view").replace(/\/$/, "");

let due = true;
try {
  // The published manifest, not the committed one: a day that was committed but not deployed is tried again.
  const { generatedAt } = await fetchJson<Manifest>(`${SITE}/data/manifest.json`);
  due = !collectedOn(generatedAt, new Date());
  console.error(`The published data is from ${generatedAt}.`);
} catch (e) {
  console.error(`Could not read the published manifest: ${e instanceof Error ? e.message : e}`);
}
console.log(`due=${due}`);
