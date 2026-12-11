/**
 * `npm run size`: compares the built site in dist/ with fixed budgets (docs/topics/performance.md).
 * With --warn an overrun is reported as a GitHub Actions warning and the exit code stays 0.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { FEATURED } from "../web/config.ts";

/**
 * Compressed size in kB. The first view is about 15 % above what was measured on 2026-12-11. The code budget was
 * raised from 560 to 580 on that day: nine features merged together (feeds, layer pages, hotspots, unusual today, series
 * per feature, feature search, list view and more) each fitted under 560 alone, but not all at once.
 */
const BUDGETS = {
  code: 580,
  firstView: 255,
};

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const kb = (files: string[]) => files.reduce((n, f) => n + gzipSync(readFileSync(f)).length, 0) / 1000;

if (!existsSync(join(dist, "assets"))) throw new Error("no dist/assets: run `npm run build` first");
// Fonts are left out: a browser only fetches the subsets a page uses.
const code = readdirSync(join(dist, "assets"))
  .filter((f) => /\.(js|css)$/.test(f))
  .map((f) => join(dist, "assets", f));
const measured: [keyof typeof BUDGETS, string, number][] = [["code", "program code", kb(code)]];

const featured = FEATURED.map((id) => join(dist, "data", "map", `${id}.json`)).filter((f) => existsSync(f));
// A build without collected data (pull requests) has no map files to measure.
if (featured.length > 0) {
  measured.push(["firstView", "first view data", kb([join(dist, "data", "layers.json"), ...featured])]);
} else console.log("first view data: not measured, the build holds no data");

const warn = process.argv.includes("--warn");
for (const [key, name, size] of measured) {
  const over = size > BUDGETS[key];
  console.log(`${name}: ${size.toFixed(0)} kB of ${BUDGETS[key]} kB compressed${over ? " (over budget)" : ""}`);
  if (!over) continue;
  if (warn) console.log(`::warning title=Size budget::${name} is ${size.toFixed(0)} kB, budget ${BUDGETS[key]} kB`);
  else process.exitCode = 1;
}
