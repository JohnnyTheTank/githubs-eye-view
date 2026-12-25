/** Sources that had to follow a change in their upstream repository. */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { querySqlite } from "../../collector/lib/sqlite.ts";
import alaskaLandSales from "../../collector/sources/alaska-land-sales.ts";
import majorMines from "../../collector/sources/major-mines.ts";
import mardiGras from "../../collector/sources/mardi-gras-parades.ts";
import { fakeContext } from "../fake-context.ts";

afterEach(() => {
  vi.useRealTimers();
});

/** The bytes of a small database built with these statements. */
function database(sql: string): Uint8Array {
  const dir = mkdtempSync(join(tmpdir(), "eye-test-"));
  try {
    const file = join(dir, "test.db");
    const db = new DatabaseSync(file);
    db.exec(sql);
    db.close();
    return readFileSync(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("querySqlite", () => {
  it("returns the rows of a query", async () => {
    const bytes = database("CREATE TABLE t (a, b); INSERT INTO t VALUES (1, 'x'), (2, 'y')");
    const rows = await querySqlite(bytes, "SELECT b FROM t WHERE a = 2");
    expect(rows.map((r) => r.b)).toEqual(["y"]);
  });
});

describe("alaska-land-sales", () => {
  const sale = (summary: string | undefined, lat: number | null = 61.7) => ({
    title: "[DNR Resource Sale] DOE, JANE Q.",
    summary,
    source: "AK Dept of Natural Resources",
    sourceUrl: "https://dnr.alaska.gov",
    lat,
    lng: -149.3,
  });
  const collect = (rows: unknown[]) =>
    alaskaLandSales.collect(
      fakeContext({ [`${alaskaLandSales.repo}/data/land_sales/latest_landsales.json`]: JSON.stringify(rows) }),
    );

  it("names the sale and its file, never the customer (ADR 0008)", async () => {
    const out = await collect([sale("File: ADL 231500 | Status: ACTIVE (50) | Type: MATERIAL SALE SITE (560)")]);
    expect(out[0].properties).toMatchObject({
      title: "Material sale site, file ADL 231500",
      label: "active",
      key: "ADL 231500",
    });
    expect(JSON.stringify(out)).not.toMatch(/jane|doe/i);
  });

  it("leaves out records without a file number or a position", async () => {
    expect(await collect([sale(undefined), sale("File: ADL 1 | Status: ACTIVE (50)", null)])).toEqual([]);
  });
});

describe("major-mines", () => {
  const table = "CREATE TABLE mines (name, company, lat REAL, lng REAL, country, commodities, kind);";
  const row = (name: string, kind: string) =>
    `INSERT INTO mines VALUES ('${name}', 'BHP', -24.3, -69.1, 'Chile', '["iron_ore","iron ore","copper"]', '${kind}');`;
  const collect = (sql: string) =>
    majorMines.collect(fakeContext({ [`${majorMines.repo}/public/data/mining.db`]: database(table + sql) }));

  it("reads the mines from the database and skips smelters and recyclers", async () => {
    const mines = Array.from({ length: 100 }, (_, i) => row(`Mine ${i}`, "mine")).join("");
    const out = await collect(mines + row("Smelter", "smelter") + row("Recycler", "recycler"));
    expect(out).toHaveLength(100);
    expect(out[0].properties).toMatchObject({ title: "Mine 0", label: "iron ore, copper", extra: { company: "BHP" } });
  });

  it("reports a table that is nearly empty", async () => {
    await expect(collect(row("Only one", "mine"))).rejects.toThrow(/only 1 mines/);
  });
});

describe("mardi-gras-parades", () => {
  const dir = `${mardiGras.repo}/data`;

  it("finds the regions under their states", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
    const parade = (i: number) => ({
      name: `Parade ${i}`,
      place: "Mobile",
      route: { group: "route-a" },
      seasons: { "2027": { runs: [{ date: "2027-01-22", time: "18:30", evidence: "confirmed" }] } },
    });
    const events = (from: number) => JSON.stringify({ events: Array.from({ length: 30 }, (_, i) => parade(from + i)) });
    const ctx = fakeContext({
      [`${dir}/edition.json`]: JSON.stringify({ states: [{ regions: ["la-nola"] }, { regions: ["al-mobile"] }] }),
      [`${dir}/regions/la-nola/events.json`]: events(0),
      [`${dir}/regions/al-mobile/events.json`]: events(30),
      [`${dir}/routes/route-a.geojson`]: JSON.stringify({
        geometry: {
          type: "LineString",
          coordinates: [
            [-88.04, 30.69],
            [-88.05, 30.7],
          ],
        },
      }),
    });
    ctx.listDir = async () => [{ name: "route-a.geojson", path: "data/routes/route-a.geojson", size: 1 }];
    const out = await mardiGras.collect(ctx);
    expect(out).toHaveLength(1);
    expect(out[0].properties).toMatchObject({ title: "Mobile: 60 parades", label: "2027-01-22" });
  });

  it("reports an edition without regions", async () => {
    const ctx = fakeContext({ [`${dir}/edition.json`]: JSON.stringify({ states: [] }) });
    await expect(mardiGras.collect(ctx)).rejects.toThrow(/no regions/);
  });
});
