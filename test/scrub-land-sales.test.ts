import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { GeoFeature } from "../collector/lib/define.ts";
import type { Manifest } from "../collector/lib/manifest.ts";
import { dayRows, parquetBytes } from "../collector/lib/parquet.ts";
import { readRows, scrubGeojson, scrubRows, scrubTar } from "../scripts/scrub-land-sales.ts";

const feature = (title: string, key: string, extra: Record<string, string>): GeoFeature => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: [-149.3, 61.7] },
  properties: { title, key, label: "Statewide", time: "2026-04-04T14:54:50.174Z", extra },
});
const sale = feature("DOE, JANE Q.", "dnr-sale-0123abcd", {
  summary: "File: ADL 1234 | Status: ACTIVE (50) | Type: TIMBER SALE (501)",
});
const other = feature("Zürich, a place", "z", { note: "stays" });
const collection = (f: GeoFeature) => JSON.stringify({ type: "FeatureCollection", features: [f] });

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "eye-scrub-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("scrubbing the land sales out of an archive", () => {
  it("renames the features and keeps everything else about them", () => {
    const [f] = JSON.parse(scrubGeojson(collection(sale))).features;
    expect(f).toEqual({
      ...sale,
      properties: { ...sale.properties, title: "Timber sale, file ADL 1234", key: "ADL 1234" },
    });
  });

  it("fails rather than leaving a name it cannot replace", () => {
    const odd = feature("DOE, JANE Q.", "k", { summary: "no file number" });
    expect(() => scrubGeojson(collection(odd))).toThrow(/not cleaned/);
  });

  it("changes one file of a tarball that tar still reads", () => {
    mkdirSync(join(dir, "in"));
    mkdirSync(join(dir, "out"));
    writeFileSync(join(dir, "in", "alaska-land-sales.geojson"), collection(sale));
    writeFileSync(join(dir, "in", "other.geojson"), collection(other));
    const tar = execFileSync("tar", ["--format", "ustar", "-cf", "-", "-C", join(dir, "in"), "."], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
    });
    writeFileSync(join(dir, "clean.tar"), scrubTar(tar));
    execFileSync("tar", ["-xf", join(dir, "clean.tar"), "-C", join(dir, "out")]);
    const read = (name: string) => readFileSync(join(dir, "out", name), "utf8");
    expect(read("other.geojson")).toBe(collection(other));
    expect(read("alaska-land-sales.geojson")).toBe(scrubGeojson(collection(sale)));
    expect(() => scrubTar(Buffer.alloc(1024))).toThrow(/found 0 times/);
  });

  it("changes only the title and key of the layer's rows in a Parquet file", async () => {
    const source = (id: string) => ({ id, repo: "a/b", category: "society", theme: "economy" });
    const manifest = { sources: [source("alaska-land-sales"), source("other")] } as unknown as Manifest;
    const rows = dayRows("2026-12-20", manifest, (id) => [id === "other" ? other : sale]);
    const bytes = new Uint8Array(parquetBytes(rows));
    const before = await readRows(bytes);
    // Reading and writing alone changes nothing.
    expect(new Uint8Array(parquetBytes(before))).toEqual(bytes);
    const after = await readRows(new Uint8Array(parquetBytes(scrubRows(before))));
    expect(after[0]).toEqual({ ...before[0], title: "Timber sale, file ADL 1234", key: "ADL 1234" });
    expect(after[1]).toEqual(before[1]);
  });
});
