/**
 * Writes the day's data as one Parquet file, for the data archive (ADR 0052, docs/features/archive.md).
 *
 *   npm run parquet                                   # data/ -> data-<day of the manifest>.parquet in the working directory
 *   npm run parquet -- --out dir/file.parquet --day 2026-12-11 --dir data --max-mb 150
 *
 * Exits with an error, and writes nothing, when the file would be larger than --max-mb.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { GeoFeature } from "./lib/define.ts";
import type { Manifest } from "./lib/manifest.ts";
import { dayRows, parquetBytes } from "./lib/parquet.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? undefined : args[i + 1];
};

const dir = resolve(opt("dir") ?? join(ROOT, "data"));
const manifest: Manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
const day = opt("day") ?? manifest.generatedAt.slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`--day must be YYYY-MM-DD, got "${day}"`);
const out = resolve(opt("out") ?? `data-${day}.parquet`);
const maxMb = Number(opt("max-mb") ?? 150);

const started = Date.now();
const rows = dayRows(day, manifest, (id) => {
  try {
    return (JSON.parse(readFileSync(join(dir, `${id}.geojson`), "utf8")) as { features: GeoFeature[] }).features;
  } catch {
    return undefined; // a source without a file has nothing to say today
  }
});
if (rows.length === 0) throw new Error(`no features found in ${dir}`);
const bytes = new Uint8Array(parquetBytes(rows));
const mb = bytes.length / 1e6;
console.log(
  `Parquet ${day}: ${rows.length} rows, ${mb.toFixed(1)} MB, ${((Date.now() - started) / 1000).toFixed(1)} s`,
);
if (mb > maxMb) throw new Error(`${out} would be ${mb.toFixed(1)} MB, over the limit of ${maxMb} MB`);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(`${out}.tmp`, bytes);
renameSync(`${out}.tmp`, out);
console.log(`Wrote ${out}`);
