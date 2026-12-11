import { describe, expect, it } from "vitest";
import { parsePhoton, photonUrl, zoomFor } from "../web/lib/places.ts";
import { fixture } from "./fake-context.ts";

describe("place search", () => {
  it("asks Photon in English, like the site", () => {
    expect(photonUrl(" Köln ")).toBe("https://photon.komoot.io/api/?q=K%C3%B6ln&limit=6&lang=en");
  });

  it("turns an answer into list entries, without repeats", () => {
    const places = parsePhoton(JSON.parse(fixture("photon-koeln.json")));
    expect(places[0]).toEqual({
      label: "Cologne",
      detail: "North Rhine-Westphalia, Germany",
      center: [6.959974, 50.938361],
      bbox: [6.7725303, 50.8304399, 7.162028, 51.0849743],
      zoom: 10,
    });
    // The town and its boundary have the same name and place: one entry.
    expect(places.filter((p) => p.label === "Kolno" && p.detail.startsWith("Podlachian"))).toHaveLength(1);
    expect(places.find((p) => p.label === "Kolonia Nowe")?.bbox).toBeUndefined();
  });

  it("skips what it cannot place", () => {
    expect(parsePhoton({ features: [{ properties: { name: "x" } }, { geometry: { coordinates: [1, 2] } }] })).toEqual(
      [],
    );
    expect(parsePhoton("<html>503</html>")).toEqual([]);
  });

  it("goes closer for smaller things", () => {
    expect(zoomFor("place", "country")).toBeLessThan(zoomFor("place", "city"));
    expect(zoomFor("place", "village")).toBeLessThan(zoomFor("man_made", "tower"));
  });
});
