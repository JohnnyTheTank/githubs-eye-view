/**
 * Downloads open reference data and writes compact lookup tables to collector/gazetteer/data/.
 * Run with `npm run gazetteer` (only needed when refreshing; the output is committed).
 *
 * - Countries: mledoze/countries (ODbL)
 * - US counties: US Census Gazetteer 2024 (public domain)
 * - Airports: OurAirports (public domain)
 * - Cities: GeoNames cities15000 (CC BY 4.0)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";
import { parseCsv } from "../lib/csv.ts";
import { fetchBytes, fetchJson, fetchText } from "../lib/fetch.ts";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "data");
mkdirSync(OUT, { recursive: true });

const r4 = (n: number) => Math.round(n * 1e4) / 1e4;

function write(name: string, data: unknown) {
  writeFileSync(join(OUT, name), JSON.stringify(data));
  console.log(`wrote ${name}`);
}

async function countries() {
  const raw = await fetchJson<any[]>("https://raw.githubusercontent.com/mledoze/countries/master/countries.json");
  write(
    "countries.json",
    raw
      .filter((c) => Array.isArray(c.latlng) && c.latlng.length === 2)
      .map((c) => ({
        iso2: c.cca2,
        iso3: c.cca3,
        num: c.ccn3 ?? "",
        name: c.name.common,
        official: c.name.official,
        alt: (c.altSpellings ?? []).filter((s: string) => s.length > 3),
        currencies: Object.keys(c.currencies ?? {}),
        lat: r4(c.latlng[0]),
        lon: r4(c.latlng[1]),
      })),
  );
}

async function usCounties() {
  const zip = await fetchBytes(
    "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_counties_national.zip",
  );
  const files = unzipSync(zip);
  const txt = new TextDecoder().decode(Object.values(files)[0]);
  const rows = parseCsv<Record<string, string>>(txt, "\t");
  const counties = rows.map((r) => ({
    fips: r.GEOID,
    name: r.NAME,
    state: r.USPS,
    lat: r4(Number(r.INTPTLAT)),
    lon: r4(Number(r.INTPTLONG)),
    land: Number(r.ALAND_SQMI),
  }));
  write(
    "us-counties.json",
    counties.map(({ land: _land, ...c }) => c),
  );
  // State centre ≈ land-area-weighted mean of county internal points.
  const acc = new Map<string, { fips: string; x: number; y: number; w: number }>();
  for (const c of counties) {
    const a = acc.get(c.state) ?? { fips: c.fips.slice(0, 2), x: 0, y: 0, w: 0 };
    a.x += c.lon * c.land;
    a.y += c.lat * c.land;
    a.w += c.land;
    acc.set(c.state, a);
  }
  write(
    "us-states.json",
    [...acc].map(([abbr, a]) => ({
      abbr,
      fips: a.fips,
      name: US_STATE_NAMES[abbr] ?? abbr,
      lon: r4(a.x / a.w),
      lat: r4(a.y / a.w),
    })),
  );
}

async function airports() {
  const rows = parseCsv<Record<string, string>>(
    await fetchText("https://davidmegginson.github.io/ourairports-data/airports.csv"),
  );
  write(
    "airports.json",
    rows
      .filter((r) => ["large_airport", "medium_airport", "small_airport"].includes(r.type))
      .filter((r) => r.iata_code || r.type !== "small_airport")
      .map((r) => ({
        iata: r.iata_code || undefined,
        icao: r.icao_code || r.gps_code || r.ident,
        name: r.name,
        city: r.municipality,
        cc: r.iso_country,
        lat: r4(Number(r.latitude_deg)),
        lon: r4(Number(r.longitude_deg)),
      })),
  );
}

async function cities() {
  const zip = await fetchBytes("https://download.geonames.org/export/dump/cities15000.zip");
  const files = unzipSync(zip);
  const txt = new TextDecoder().decode(files["cities15000.txt"]);
  const out: [string, string, string, string, number, number, number][] = [];
  for (const line of txt.split("\n")) {
    const f = line.split("\t");
    if (f.length < 15) continue;
    // name, asciiname, country, admin1, lat, lon, population
    out.push([f[1], f[2], f[8], f[10], r4(Number(f[4])), r4(Number(f[5])), Number(f[14])]);
  }
  write("cities.json", out);
}

const US_STATE_NAMES: Record<string, string> = {
  AL: "Alabama",
  AK: "Alaska",
  AZ: "Arizona",
  AR: "Arkansas",
  CA: "California",
  CO: "Colorado",
  CT: "Connecticut",
  DE: "Delaware",
  DC: "District of Columbia",
  FL: "Florida",
  GA: "Georgia",
  HI: "Hawaii",
  ID: "Idaho",
  IL: "Illinois",
  IN: "Indiana",
  IA: "Iowa",
  KS: "Kansas",
  KY: "Kentucky",
  LA: "Louisiana",
  ME: "Maine",
  MD: "Maryland",
  MA: "Massachusetts",
  MI: "Michigan",
  MN: "Minnesota",
  MS: "Mississippi",
  MO: "Missouri",
  MT: "Montana",
  NE: "Nebraska",
  NV: "Nevada",
  NH: "New Hampshire",
  NJ: "New Jersey",
  NM: "New Mexico",
  NY: "New York",
  NC: "North Carolina",
  ND: "North Dakota",
  OH: "Ohio",
  OK: "Oklahoma",
  OR: "Oregon",
  PA: "Pennsylvania",
  RI: "Rhode Island",
  SC: "South Carolina",
  SD: "South Dakota",
  TN: "Tennessee",
  TX: "Texas",
  UT: "Utah",
  VT: "Vermont",
  VA: "Virginia",
  WA: "Washington",
  WV: "West Virginia",
  WI: "Wisconsin",
  WY: "Wyoming",
  PR: "Puerto Rico",
};

await Promise.all([countries(), usCounties(), airports(), cities()]);
