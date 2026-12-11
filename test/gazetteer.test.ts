import { describe, expect, it } from "vitest";
import { Gazetteer, norm } from "../collector/lib/gazetteer.ts";

const gaz = new Gazetteer();

describe("gazetteer", () => {
  it("normalises names", () => {
    expect(norm("Köln")).toBe("koln");
    expect(norm("St. Louis")).toBe("st louis");
  });

  it("finds countries by code, name and alias", () => {
    expect(gaz.country("DE")?.iso3).toBe("DEU");
    expect(gaz.country("DEU")?.iso2).toBe("DE");
    expect(gaz.country("Germany")?.iso2).toBe("DE");
    expect(gaz.country("USA")?.iso2).toBe("US");
    expect(gaz.countryByCurrency("ARS")?.iso2).toBe("AR");
  });

  it("finds US states and counties", () => {
    expect(gaz.usState("CA")?.name).toBe("California");
    expect(gaz.usState("Texas")?.abbr).toBe("TX");
    expect(gaz.usCounty("6037")?.name).toMatch(/Los Angeles/);
    expect(gaz.usCountyByName("Allegheny", "PA")?.fips).toBe("42003");
  });

  it("finds airports by IATA and ICAO", () => {
    expect(gaz.airport("FRA")?.cc).toBe("DE");
    expect(gaz.airport("KBOS")?.iata).toBe("BOS");
  });

  it("resolves cities and free-text places", () => {
    expect(gaz.city("Paris", "FR")?.cc).toBe("FR");
    expect(gaz.place("New York, NY")?.lon).toBeCloseTo(-74, 0);
    const austin = gaz.place("Austin, TX");
    expect(austin?.lat).toBeCloseTo(30.27, 0);
    expect(gaz.place("London, UK")?.lon).toBeCloseTo(-0.13, 0);
  });

  it("tells country codes from US states by the city named", () => {
    const at = (text: string) => {
      const p = gaz.place(text) as { name: string; cc?: string; iso2?: string } | undefined;
      return `${p?.name} ${p?.cc ?? p?.iso2 ?? ""}`.trim();
    };
    expect(at("Toronto, CA")).toBe("Toronto CA");
    expect(at("Berlin, DE")).toBe("Berlin DE");
    expect(at("Mumbai, IN")).toBe("Mumbai IN");
    expect(at("Atlanta, Georgia")).toMatch(/^Atlanta US$/);
    expect(at("Tbilisi, Georgia")).toBe("Tbilisi GE");
    // American places keep their state.
    expect(gaz.place("San Jose, CA")?.lon).toBeCloseTo(-121.9, 0);
    expect(gaz.place("Indianapolis, IN")?.lon).toBeCloseTo(-86.2, 0);
    expect(gaz.place("Wilmington, DE")?.lon).toBeCloseTo(-75.5, 0);
    // An unknown town with a two-letter code still lands in the state.
    expect(gaz.place("Nowheresville, CA")?.name).toBe("California");
  });
});
