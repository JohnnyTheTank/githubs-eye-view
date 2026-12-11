/**
 * Downloads the daily archives of the last days into history/<day>/. The build derives the map files of those days
 * from them (docs/features/archive.md). A day without an archive is simply missing.
 *
 *   npm run history
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchBytes, HttpError } from "./lib/fetch.ts";
import { archiveName, archiveUrl, pastDays } from "./lib/history.ts";
import type { Manifest } from "./lib/manifest.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "history");
const REPO = process.env.GITHUB_REPOSITORY ?? "JohnnyTheTank/githubs-eye-view";

const manifest: Manifest = JSON.parse(readFileSync(join(ROOT, "data", "manifest.json"), "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "eye-history-"));
rmSync(OUT, { recursive: true, force: true });

let got = 0;
for (const day of pastDays(manifest.generatedAt)) {
  try {
    const file = join(tmp, archiveName(day));
    writeFileSync(file, await fetchBytes(archiveUrl(REPO, day), { maxBytes: 500 * 1024 * 1024, timeoutMs: 180_000 }));
    mkdirSync(join(OUT, day), { recursive: true });
    execFileSync("tar", ["-xzf", file, "-C", join(OUT, day)]);
    rmSync(file);
    got++;
  } catch (e) {
    // Not archived (404) is normal; anything else must not hold back the deploy either.
    if (!(e instanceof HttpError && e.status === 404)) {
      console.warn(`could not fetch ${day}: ${e instanceof Error ? e.message : e}`);
      rmSync(join(OUT, day), { recursive: true, force: true });
    }
  }
}
rmSync(tmp, { recursive: true, force: true });
console.log(`History: ${got} past days.`);
