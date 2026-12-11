import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "gazetteer", "data");
const load = <T>(name: string): T => JSON.parse(readFileSync(join(DIR, name), "utf8"));

export interface Place {
  name: string;
  lon: number;
  lat: number;
}
export interface Country extends Place {
  iso2: string;
  iso3: string;
}
export interface UsState extends Place {
  abbr: string;
  fips: string;
}
export interface UsCounty extends Place {
  fips: string;
  state: string;
}
export interface Airport extends Place {
  iata?: string;
  icao: string;
  city: string;
  cc: string;
}
export interface City extends Place {
  cc: string;
  admin1: string;
  pop: number;
}

/** Lower-case, strip accents and punctuation: "Köln" → "koln", "St. Louis" → "st louis". */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export class Gazetteer {
  private countriesByKey = new Map<string, Country>();
  private countriesByCurrency = new Map<string, Country>();
  private statesByKey = new Map<string, UsState>();
  private countiesByFips = new Map<string, UsCounty>();
  private countiesByName = new Map<string, UsCounty>();
  private airportsByCode = new Map<string, Airport>();
  private citiesByName = new Map<string, City[]>();

  constructor() {
    for (const c of load<any[]>("countries.json")) {
      const country: Country = { iso2: c.iso2, iso3: c.iso3, name: c.name, lon: c.lon, lat: c.lat };
      for (const k of [c.iso2, c.iso3, c.num, c.name, c.official, ...c.alt]) {
        if (k && !this.countriesByKey.has(norm(k))) this.countriesByKey.set(norm(k), country);
      }
      for (const cur of c.currencies)
        if (!this.countriesByCurrency.has(cur)) this.countriesByCurrency.set(cur, country);
    }
    // Common extra spellings
    const aliases: Record<string, string> = {
      "united states of america": "US",
      usa: "US",
      "u s": "US",
      uk: "GB",
      "great britain": "GB",
      england: "GB",
      scotland: "GB",
      wales: "GB",
      "northern ireland": "GB",
      russia: "RU",
      "south korea": "KR",
      "north korea": "KP",
      "korea republic of": "KR",
      iran: "IR",
      syria: "SY",
      vietnam: "VN",
      "viet nam": "VN",
      laos: "LA",
      "czech republic": "CZ",
      czechia: "CZ",
      turkey: "TR",
      turkiye: "TR",
      "ivory coast": "CI",
      "cote d ivoire": "CI",
      "democratic republic of the congo": "CD",
      "dr congo": "CD",
      drc: "CD",
      "republic of the congo": "CG",
      bolivia: "BO",
      venezuela: "VE",
      tanzania: "TZ",
      moldova: "MD",
      palestine: "PS",
      gaza: "PS",
      taiwan: "TW",
      "hong kong": "HK",
      macau: "MO",
      "the netherlands": "NL",
      holland: "NL",
      "cape verde": "CV",
      eswatini: "SZ",
      swaziland: "SZ",
      burma: "MM",
      "east timor": "TL",
      kosovo: "XK",
      "vatican city": "VA",
    };
    for (const [k, iso2] of Object.entries(aliases)) {
      const c = this.countriesByKey.get(norm(iso2));
      if (c) this.countriesByKey.set(norm(k), c);
    }

    for (const s of load<any[]>("us-states.json")) {
      const st: UsState = { abbr: s.abbr, fips: s.fips, name: s.name, lon: s.lon, lat: s.lat };
      for (const k of [s.abbr, s.fips, s.name]) this.statesByKey.set(norm(k), st);
    }
    for (const c of load<any[]>("us-counties.json")) {
      const county: UsCounty = { fips: c.fips, name: c.name, state: c.state, lon: c.lon, lat: c.lat };
      this.countiesByFips.set(c.fips, county);
      const bare = norm(
        c.name.replace(/\s+(County|Parish|Borough|Census Area|Municipality|city|City and Borough)$/i, ""),
      );
      this.countiesByName.set(`${c.state}|${bare}`, county);
      this.countiesByName.set(`${c.state}|${norm(c.name)}`, county);
    }
    for (const a of load<any[]>("airports.json")) {
      const ap: Airport = { iata: a.iata, icao: a.icao, name: a.name, city: a.city, cc: a.cc, lon: a.lon, lat: a.lat };
      if (a.iata && !this.airportsByCode.has(a.iata)) this.airportsByCode.set(a.iata, ap);
      if (a.icao && !this.airportsByCode.has(a.icao)) this.airportsByCode.set(a.icao, ap);
    }
    for (const [name, ascii, cc, admin1, lat, lon, pop] of load<any[]>("cities.json")) {
      const city: City = { name, cc, admin1, lat, lon, pop };
      for (const k of new Set([norm(name), norm(ascii)])) {
        const list = this.citiesByName.get(k) ?? [];
        list.push(city);
        this.citiesByName.set(k, list);
      }
    }
    for (const list of this.citiesByName.values()) list.sort((a, b) => b.pop - a.pop);
  }

  /** ISO2, ISO3, numeric code, English name or common alias. */
  country(key: string | undefined | null): Country | undefined {
    if (!key) return undefined;
    return this.countriesByKey.get(norm(String(key)));
  }

  /** ISO 4217 currency code → the (most prominent) country using it. */
  countryByCurrency(code: string): Country | undefined {
    return this.countriesByCurrency.get(code.toUpperCase());
  }

  /** "CA", "California" or FIPS "06". */
  usState(key: string | undefined | null): UsState | undefined {
    if (!key) return undefined;
    return this.statesByKey.get(norm(String(key)));
  }

  /** 5-digit county FIPS (leading zeros are added). */
  usCounty(fips: string | number): UsCounty | undefined {
    return this.countiesByFips.get(String(fips).padStart(5, "0"));
  }

  /** County by name within a state ("Cook", "IL"). "County" suffix is optional. */
  usCountyByName(name: string, state: string): UsCounty | undefined {
    const st = this.usState(state)?.abbr ?? state;
    const bare = norm(name.replace(/\s+(County|Parish|Borough)$/i, ""));
    return this.countiesByName.get(`${st}|${bare}`) ?? this.countiesByName.get(`${st}|${norm(name)}`);
  }

  /** IATA (3 letters) or ICAO (4 letters). */
  airport(code: string | undefined | null): Airport | undefined {
    if (!code) return undefined;
    return this.airportsByCode.get(code.trim().toUpperCase());
  }

  /**
   * City by name (population ≥ 15 000). With `cc` (ISO2) the match is restricted to that country,
   * with `admin1` (GeoNames admin1 code, e.g. US state abbreviation) further narrowed. Largest wins.
   */
  city(name: string | undefined | null, cc?: string, admin1?: string, strict = false): City | undefined {
    if (!name) return undefined;
    // GeoNames calls it "New York City"; everybody else writes "New York".
    const key = norm(name) === "new york" ? "new york city" : norm(name);
    const list = this.citiesByName.get(key);
    if (!list) return undefined;
    const inCountry = cc ? list.filter((c) => c.cc === cc.toUpperCase()) : list;
    if (admin1) {
      const hit = inCountry.find((c) => c.admin1 === admin1);
      if (hit) return hit;
      // Strict: a city of that name in another state is not the one meant.
      if (strict) return undefined;
    }
    return inCountry[0];
  }

  /**
   * Parses free-text locations like "Austin, TX", "London, UK", "Berlin, Germany", "Remote in USA".
   * Returns the best city, falling back to a US state or a country.
   */
  place(text: string | undefined | null): Place | undefined {
    if (!text) return undefined;
    const parts = text
      .split(/[,/|;]/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return undefined;
    const first = parts[0];
    const rest = parts.slice(1).join(" ");
    if (rest) {
      // "CA", "DE", "IN" and "Georgia" are US states and countries: the one that has a city of that name wins.
      const region = parts[1];
      const st = this.usState(region);
      const inState = st && this.city(first, "US", st.abbr, true);
      if (inState) return inState;
      const co = this.country(parts[parts.length - 1]);
      const inCountry = co && this.city(first, co.iso2);
      if (inCountry) return inCountry;
      // Without a known city, a two-letter code is taken as a US state, as most such listings are American.
      if (st && region.length <= 2) return st;
      if (co) return co;
      if (st) return st;
    }
    return this.city(first) ?? this.country(first) ?? this.usState(first);
  }
}
