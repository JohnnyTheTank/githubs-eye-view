import { describe, expect, it } from "vitest";
import { aedGrid } from "../../collector/sources/_aed-grid.ts";
import { jobsPerCity } from "../../collector/sources/_city-jobs.ts";
import { median, priceGrid } from "../../collector/sources/_fuel-grid.ts";
import { CHINA, SOUTH_AFRICA, SRI_LANKA, ZIMBABWE } from "../../collector/sources/_reservoir-positions.ts";
import { GERMAN_STATES, isoWeekStart } from "../../collector/sources/_rki.ts";

describe("_aed-grid", () => {
  it("counts defibrillators per square and skips missing positions", () => {
    const out = aedGrid(
      [
        { lon: 8.0001, lat: 50.0001, place: "Town hall", allDay: true },
        { lon: 8.0003, lat: 50.0003, allDay: false },
        { lon: 9, lat: 51, allDay: false },
        { lon: 0, lat: 0, allDay: true },
      ],
      "Testland",
    );
    expect(out.map((f) => f.properties.title)).toEqual(["2 defibrillators in Testland", "Defibrillator in Testland"]);
    expect(out[0].properties.extra).toMatchObject({ reachable_around_the_clock: 1, places: "Town hall" });
  });
});

describe("_city-jobs", () => {
  it("names only employers with several ads, as one-off advertisers may be private people", () => {
    const city = { name: "Köln", lon: 6.96, lat: 50.94 } as never;
    const ads = ["Big GmbH", "Big GmbH", "Big GmbH", "Jane Doe"].map((employer) => ({ city, employer }));
    const [dot] = jobsPerCity([...ads, { city: undefined }], { url: "https://example.org", noun: "job" });
    expect(dot.properties).toMatchObject({ value: 4, label: "4 jobs", extra: { top_employers: "Big GmbH (3)" } });
  });
});

describe("_fuel-grid", () => {
  it("shows the median price of a grid cell", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    const station = (lon: number, price: number) => ({ lon, lat: 50, price, town: "A", time: "2026-12-11" });
    const [dot] = priceGrid(
      [station(8.1, 1.5), station(8.2, 1.7), station(8.3, 1.6)],
      1,
      (m) => `${m} €`,
      "https://example.org",
      (x) => Math.round(x * 100) / 100,
    );
    expect(dot.properties).toMatchObject({
      title: "A area",
      value: 1.6,
      label: "1.6 €",
      extra: { stations: 3, cheapest: 1.5, dearest: 1.7 },
    });
  });
});

describe("_fuel-grid keys", () => {
  it("keeps a cell's key when its dot moves and changes its name", () => {
    const grid = (lon: number, town: string) =>
      priceGrid(
        [{ lon, lat: 50, price: 1.5, town, time: "2026-12-11" }],
        1,
        (m) => `${m} €`,
        "https://example.org",
        (x) => x,
      )[0];
    expect(grid(8.1, "A").properties.key).toBe(grid(8.9, "B").properties.key);
    expect(grid(8.1, "A").properties.key).not.toBe(grid(9.1, "A").properties.key);
  });
});

describe("_rki", () => {
  it("knows the 16 states and the Monday of an ISO week", () => {
    expect(Object.keys(GERMAN_STATES)).toHaveLength(16);
    expect(isoWeekStart("2026-W01")).toBe("2025-12-29");
    expect(isoWeekStart("2026-W49")).toBe("2026-11-30");
    expect(isoWeekStart("December")).toBeUndefined();
  });
});

describe("_reservoir-positions", () => {
  it.each([
    ["South Africa", SOUTH_AFRICA, [16, -35, 33, -22]],
    ["Zimbabwe", ZIMBABWE, [25, -23, 34, -15]],
    ["Sri Lanka", SRI_LANKA, [79, 5.5, 82, 10]],
    ["China", CHINA, [73, 18, 135, 54]],
  ] as const)("keeps every position inside %s and cites where it came from", (_, table, box) => {
    for (const [id, [lon, lat, source]] of Object.entries(table)) {
      expect(lon, id).toBeGreaterThan(box[0]);
      expect(lat, id).toBeGreaterThan(box[1]);
      expect(lon, id).toBeLessThan(box[2]);
      expect(lat, id).toBeLessThan(box[3]);
      expect(source, id).toMatch(/^[wrnQ]\d+$/);
    }
  });
});
