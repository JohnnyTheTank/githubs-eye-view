/**
 * Takes the customers' names out of one daily archive (ADR 0008). From 2026-12-15 on, `alaska-land-sales` had them as
 * titles, and hashed into the keys. Writes a cleaned copy and changes nothing else; it uploads nothing.
 *
 *   npx tsx scripts/scrub-land-sales.ts data-2026-12-20.tar.gz cleaned/data-2026-12-20.tar.gz
 *   npx tsx scripts/scrub-land-sales.ts data-2026-12-20.parquet cleaned/data-2026-12-20.parquet
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { parquetReadObjects } from "hyparquet";
import type { FeatureProps } from "../collector/lib/define.ts";
import { parquetBytes, type Row } from "../collector/lib/parquet.ts";
import { saleName } from "../collector/sources/alaska-land-sales.ts";

const SOURCE = "alaska-land-sales";
const BLOCK = 512;

/** The new title and key, from the summary. Fails instead of leaving a name in place. */
function cleanName(extra: FeatureProps["extra"] | null) {
  const summary = extra?.summary;
  const name = saleName(typeof summary === "string" ? summary : undefined);
  if (!name) throw new Error("a sale without a file number in its summary: not cleaned");
  return name;
}

/** The layer's GeoJSON with every feature renamed. */
export function scrubGeojson(text: string): string {
  const data = JSON.parse(text);
  for (const f of data.features) Object.assign(f.properties, cleanName(f.properties.extra));
  return JSON.stringify(data);
}

/** Replaces the layer's file in a tar archive. All other bytes are copied: names, dates, owners and contents. */
export function scrubTar(tar: Buffer): Buffer {
  const out: Buffer[] = [];
  let found = 0;
  let at = 0;
  while (at < tar.length && tar[at] !== 0) {
    const header = Buffer.from(tar.subarray(at, at + BLOCK));
    const name = header.toString("utf8", 0, 100).replace(/\0.*$/s, "");
    const size = Number.parseInt(header.toString("latin1", 124, 136), 8);
    if (!(size >= 0)) throw new Error(`${name}: unreadable size`);
    const body = tar.subarray(at + BLOCK, at + BLOCK + size);
    const end = at + BLOCK + Math.ceil(size / BLOCK) * BLOCK;
    if (name.replace(/^\.\//, "") === `${SOURCE}.geojson`) {
      const clean = Buffer.from(scrubGeojson(body.toString("utf8")));
      header.write(`${clean.length.toString(8).padStart(11, "0")}\0`, 124, "latin1");
      // The checksum is the sum of the header's bytes, with its own field read as spaces.
      header.fill(" ", 148, 156);
      const sum = header.reduce((a, b) => a + b, 0);
      header.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, "latin1");
      out.push(header, clean, Buffer.alloc((BLOCK - (clean.length % BLOCK)) % BLOCK));
      found++;
    } else {
      out.push(tar.subarray(at, end));
    }
    at = end;
  }
  if (found !== 1) throw new Error(`${SOURCE}.geojson found ${found} times`);
  out.push(tar.subarray(at));
  return Buffer.concat(out);
}

/** The rows of a Parquet archive as the writer takes them. */
export async function readRows(bytes: Uint8Array): Promise<Row[]> {
  const rows = await parquetReadObjects({
    file: new Uint8Array(bytes).buffer,
    compressors: { GZIP: (b: Uint8Array, length: number) => new Uint8Array(gunzipSync(b)).subarray(0, length) },
  });
  const ms = (d: Date | null | undefined) => d?.getTime() ?? null;
  return rows.map(
    (r) =>
      ({
        ...r,
        day: r.day.toISOString().slice(0, 10),
        time: ms(r.time),
        first_seen: ms(r.first_seen),
      }) as unknown as Row,
  );
}

/** Renames the layer's rows; the other rows are passed on as they are. */
export function scrubRows(rows: Row[]): Row[] {
  const clean = rows.map((r) => (r.source_id === SOURCE ? { ...r, ...cleanName(r.extra) } : r));
  if (!clean.some((r) => r.source_id === SOURCE)) throw new Error(`no rows of ${SOURCE}`);
  return clean;
}

async function main([from, to]: string[]) {
  if (!from || !to) throw new Error("usage: scrub-land-sales.ts <archive> <cleaned copy>");
  if (existsSync(to)) throw new Error(`${to} exists already`);
  const bytes = readFileSync(from);
  const clean = from.endsWith(".parquet")
    ? new Uint8Array(parquetBytes(scrubRows(await readRows(bytes))))
    : gzipSync(scrubTar(gunzipSync(bytes)));
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, clean);
  console.log(`${to}: ${(clean.length / 1e6).toFixed(1)} MB (was ${(bytes.length / 1e6).toFixed(1)} MB)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
