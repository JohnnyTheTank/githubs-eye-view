import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ADSB_DAY_REPO, latestDay } from "../../collector/sources/_adsb-day.ts";
import { weekOfScreenings } from "../../collector/sources/_cinema-showtimes.ts";
import { CONFLICT_REPO, conflictEvents } from "../../collector/sources/_conflict-events.ts";
import { latestState } from "../../collector/sources/_daily-ndjson.ts";
import { FLYWAY_REPO, flywayDetections } from "../../collector/sources/_flyway-risk.ts";
import { latestDaily, RESERVOIR_REPO, reservoirPoints, table } from "../../collector/sources/_global-reservoirs.ts";
import { GRADSIGNAL_REPO, gradsignalFeed, gradsignalPoint, tidy } from "../../collector/sources/_gradsignal.ts";
import { OCEANUS_REPO, oceanusShips } from "../../collector/sources/_oceanus.ts";
import { OURAIRPORTS_REPO, ourAirportsCsv } from "../../collector/sources/_ourairports.ts";
import { airlinePairs, OVERHEAD_REPO, pairFeature } from "../../collector/sources/_overhead.ts";
import { punSites } from "../../collector/sources/_pun-chargers.ts";
import { weeklyStateCases } from "../../collector/sources/_rki-cases.ts";
import { venueWeek } from "../../collector/sources/_venue-shows.ts";
import { WASTEWATER_REPO, wastewaterLevels } from "../../collector/sources/_wastewaterscan.ts";
import hongKongCourses from "../../collector/sources/hong-kong-sports-courses.ts";
import lyonElevators from "../../collector/sources/lyon-elevator-outages.ts";
import { fakeContext, fixture } from "../fake-context.ts";

// The fixtures were cut on this day; several helpers reject or skip old data.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
});
afterAll(() => {
  vi.useRealTimers();
});

describe("_global-reservoirs", () => {
  const ctx = fakeContext({
    [`${RESERVOIR_REPO}/daily/t_2026-12-10.csv`]: fixture("reservoir-daily.csv"),
    [`${RESERVOIR_REPO}/meta.csv`]: fixture("reservoir-meta.csv"),
    [`${RESERVOIR_REPO}/empty.csv`]: "reservoir_id\n",
  });

  it("takes the newest day file and draws the reservoirs", async () => {
    const [meta, latest] = [await table(ctx, "meta.csv"), await latestDaily(ctx, "daily/t")];
    const out = reservoirPoints(meta, latest, (r) => ({ pct: Number(r["storage_pct_current (%)"]), extra: {} }));
    expect(out).toHaveLength(4);
    expect(out.find((f) => f.properties.value === 75)?.properties.label).toBe("75% full");
  });

  it("reports missing and empty files", async () => {
    await expect(latestDaily(ctx, "daily/other")).rejects.toThrow(/past week/);
    await expect(table(ctx, "empty.csv")).rejects.toThrow(/is empty/);
  });
});

describe("_gradsignal", () => {
  const url = `${GRADSIGNAL_REPO}/v1/water-srbija.json`;

  it("reads a fresh feed and turns [lat, lon] around", async () => {
    const d = await gradsignalFeed(fakeContext({ [url]: fixture("gradsignal-water.json") }), "water-srbija");
    const [lon, lat] = gradsignalPoint(d.notices[0].locations[0].geo) ?? [0, 0];
    expect(lon).toBeGreaterThan(18);
    expect(lon).toBeLessThan(24);
    expect(lat).toBeGreaterThan(42);
    expect(gradsignalPoint(undefined)).toBeUndefined();
  });

  it("rejects a feed that has stopped updating", async () => {
    const old = JSON.stringify({ notices: [], generated_at: "2026-12-01T00:00:00Z" });
    await expect(gradsignalFeed(fakeContext({ [url]: old }), "water-srbija")).rejects.toThrow(/stale/);
  });

  it("calms capitals", () => {
    expect(tidy("KNEZA MILOŠA")).toBe("Kneza Miloša");
    expect(tidy("Kneza Miloša")).toBe("Kneza Miloša");
    expect(tidy(null)).toBeUndefined();
  });
});

describe("_overhead", () => {
  it("counts airport pairs in both directions and tolerates an airline without a file", async () => {
    const ctx = fakeContext({
      [`${OVERHEAD_REPO}/latest.json`]: fixture("overhead-latest.json"),
      [`${OVERHEAD_REPO}/airports.tsv`]: fixture("overhead-airports.tsv"),
      [`${OVERHEAD_REPO}/routes/D/DLH.csv`]: fixture("overhead-dlh.csv"),
    });
    const { date, pairs } = await airlinePairs(ctx, { DLH: "Lufthansa", XXX: "Silent Air" });
    expect(date).toBe("2026-12-10");
    const both = pairs.find((p) => p.flights === 13);
    expect([both?.a.code, both?.b.code]).toEqual(["EDDF", "EDDM"]);
    expect(both?.airlines).toEqual([["Lufthansa", 13]]);
    expect(pairFeature(pairs[0], date, 1, "x").properties.extra?.airlines).toBe("Lufthansa");
  });
});

describe("_ourairports", () => {
  it("parses the CSV", async () => {
    const ctx = fakeContext({ [`${OURAIRPORTS_REPO}/navaids.csv`]: fixture("ourairports-navaids.csv") });
    const rows = await ourAirportsCsv(ctx, "navaids.csv");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ ident: "1A", type: "NDB" });
  });
});

describe("_adsb-day", () => {
  it("goes back until it finds a release", async () => {
    const url = `https://github.com/${ADSB_DAY_REPO}/releases/download/d-2026-12-08/flights-2026-12-08.json.gz`;
    const ctx = fakeContext({ [url]: gzipSync(JSON.stringify({ day: "2026-12-08" })) });
    expect(await latestDay(ctx, "flights")).toEqual({ day: "2026-12-08" });
    await expect(latestDay(fakeContext({}), "routes")).rejects.toThrow(/past 10 days/);
  });
});

describe("_wastewaterscan", () => {
  it("shows only plants with a recent sample", async () => {
    const ctx = fakeContext({ [`${WASTEWATER_REPO}/docs/data.json`]: fixture("wastewater.json") });
    const out = await wastewaterLevels(ctx, "SC2_N");
    expect(out.map((f) => f.properties.title)).toEqual([
      "Village Creek Water Reclamation Facility",
      "Salina Wastewater Treatment Plant",
    ]);
    expect(out[0].properties).toMatchObject({ value: 5, label: "high" });
  });
});

describe("_rki-cases", () => {
  it("uses the last complete week and the total over all ages", async () => {
    const out = await weeklyStateCases(fakeContext({ u: fixture("rki-influenza.tsv") }), "u", "influenza");
    expect(out.map((f) => f.properties.title).sort()).toEqual(["Bavaria", "Hamburg"]);
    const bavaria = out.find((f) => f.properties.title === "Bavaria")?.properties;
    expect(bavaria).toMatchObject({ value: 2.95, label: "391 influenza cases", time: "2026-11-23" });
    expect(bavaria?.extra).toMatchObject({ week: "2026-W48", cases_week_before: 328 });
  });
});

describe("_pun-chargers", () => {
  it("joins charging points into sites and drops removed ones", async () => {
    const ctx = fakeContext({ "a/b/docs/evcharging_snapshot.json": fixture("pun-snapshot.json") });
    const out = await punSites(ctx, "a/b");
    expect(out).toHaveLength(2);
    expect(out[1].properties).toMatchObject({ label: "2 of 2 free", extra: { strongest_plug_kw: 180 } });
  });
});

describe("_oceanus", () => {
  it("returns only the asked ship classes", async () => {
    const ctx = fakeContext({ [`${OCEANUS_REPO}/data/vessels.json`]: fixture("oceanus-vessels.json") });
    const out = await oceanusShips(ctx, ["Cargo", "Tanker", "Passenger / Cruise"]);
    expect(out.length).toBeGreaterThan(0);
    expect(out.map((f) => f.properties.title)).not.toContain("MADE-UP YACHT");
  });
});

describe("_flyway-risk", () => {
  it("counts detections per county", async () => {
    const ctx = fakeContext({ [`${FLYWAY_REPO}/web/public/data/weeks.json`]: fixture("flyway-weeks.json") });
    const out = await flywayDetections(ctx, "wild");
    expect(out.length).toBeGreaterThan(5);
    expect(out.every((f) => f.properties.title.includes(", "))).toBe(true);
    expect(out.reduce((n, f) => n + (f.properties.value ?? 0), 0)).toBeLessThanOrEqual(45);
  });
});

describe("_daily-ndjson", () => {
  it("replays the newest day file over its keyframe", async () => {
    const ctx = fakeContext({ "a/b/data/carpark/2026/12/10.ndjson": fixture("sg-carpark.ndjson") });
    const { time, state } = await latestState<[number, number]>(ctx, "a/b", "carpark");
    expect(time).toBe("2026-12-10T18:45:44+08:00");
    expect(state.get("A101")).toEqual([114, 203]);
    await expect(latestState(ctx, "a/b", "taxi")).rejects.toThrow(/no recent taxi/);
  });
});

describe("_cinema-showtimes", () => {
  it("counts a week of screenings for the known cinemas", async () => {
    vi.setSystemTime(new Date("2026-11-21T00:00:00Z"));
    const ctx = fakeContext({ u: fixture("showtimes.json") });
    const out = await weekOfScreenings(ctx, "u", { シネマヴェーラ渋谷: ["Cinemavera", 139.69, 35.66] }, 9);
    expect(out).toHaveLength(1);
    expect(out[0].properties).toMatchObject({ title: "Cinemavera", label: "4 screenings this week" });
  });
});

describe("_conflict-events", () => {
  it("keeps the headline and the report's status, but not the caption", async () => {
    const ctx = fakeContext({ [`${CONFLICT_REPO}/data/sudan.json`]: fixture("conflict-events.json") });
    const out = await conflictEvents(ctx, "sudan.json");
    expect(out).toHaveLength(2);
    expect(out[0].properties).toMatchObject({
      key: "abyei-drone-strikes-1019",
      label: "drone",
      time: "2026-10-19T12:00:00Z",
      extra: { status: "confirmed", place: "Abyei" },
    });
    expect(out[1].properties.extra?.status).toBe("unverified");
    expect(JSON.stringify(out)).not.toContain("peacekeeping chief");
    await expect(conflictEvents(ctx, "gaza.json")).rejects.toThrow();
  });
});

describe("_venue-shows", () => {
  it("counts the coming week's screenings per cinema and leaves out cinemas without any", () => {
    const venues = [
      { id: "a", name: "A", lon: -93.6, lat: 41.6 },
      { id: "b", name: "B", lon: -86.1, lat: 39.8 },
    ];
    const show = (start: string, film: string) => ({ venue: "a", film, start });
    const out = venueWeek(
      venues,
      [
        show("2026-12-11T15:45:00-05:00", "Behemoth!"),
        show("2026-12-17T20:00:00", "Behemoth!"),
        show("2026-12-18T20:00:00", "Next week"),
        show("2026-12-01T20:00:00", "Last week"),
      ],
      Date.parse("2026-12-11T12:00:00Z"),
    );
    expect(out).toHaveLength(1);
    expect(out[0].properties).toMatchObject({ title: "A", value: 2, extra: { films: 1 } });
    expect(() => venueWeek(venues, [], Date.now())).toThrow(/nothing on/);
  });
});

describe("lyon-elevator-outages", () => {
  const row = (code: number, name: string, type = "ASCENSEUR", start = "2026-12-10T00:00+01:00") => ({
    code_station: code,
    nom_station: name,
    type_equipement: type,
    equipement: "accès",
    debut_indispo: start,
    date_maj: "2026-12-11T12:00+01:00",
  });
  const ctx = (rows: unknown) =>
    fakeContext({
      "LeMyst/ascenseurs-lyon/data/dernier_releve.json": JSON.stringify(rows),
      "LeMyst/ascenseurs-lyon/data/stations.toml":
        '[lignes.A]\nnom = "Métro A"\n\n[stations.48]\nnom = "Stade de Gerland"\nlignes = ["B"]\n\n[stations.48.quais]\n',
    });

  it("takes the station name from stations.toml, else from the feed", async () => {
    const out = await lyonElevators.collect(
      ctx([
        row(48, "Stade de Gerland Le LOU"),
        row(48, "Stade de Gerland Le LOU", "ESCALIER"),
        row(17, "Cusset"),
        row(18, "Flachet", "ASCENSEUR", "2026-12-20T00:00+01:00"),
      ]),
    );
    expect(out.map((f) => [f.properties.title, f.properties.value])).toEqual([
      ["Stade de Gerland", 2],
      ["Cusset", 1],
    ]);
    expect(out[0].properties.extra).toMatchObject({ lifts: 1, escalators: 1 });
  });

  it("reports changed fields instead of guessing", async () => {
    const { code_station: _, ...renamed } = row(17, "Cusset");
    await expect(lyonElevators.collect(ctx([renamed]))).rejects.toThrow(/unexpected fields/);
    await expect(lyonElevators.collect(ctx([row(17, "Cusset", "LIFT")]))).rejects.toThrow(/unexpected fields/);
  });
});

describe("hong-kong-sports-courses", () => {
  it("leaves out a course without a venue instead of failing", async () => {
    const course = { type_en: "Tai Chi", district_en: "Yuen Long", end: "2027-02-20" };
    const ctx = fakeContext({
      [`${hongKongCourses.repo}/data/smartplay_activities.json`]: JSON.stringify([
        { ...course, venue_en: "Blake Garden (Soccer Pitch)", left: 5 },
        { ...course, venue_en: null, left: 19 },
      ]),
      [`${hongKongCourses.repo}/data/lcsd_facilities.geojson`]: JSON.stringify({
        features: [
          { properties: { Name_en: "Blake Garden" }, geometry: { type: "Point", coordinates: [114.148, 22.284] } },
        ],
      }),
    });
    const out = await hongKongCourses.collect(ctx);
    expect(out.map((f) => [f.properties.title, f.properties.value])).toEqual([["Blake Garden (Soccer Pitch)", 5]]);
  });
});
