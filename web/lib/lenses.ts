/**
 * Lenses: curated layer selections that cut across themes (a source has exactly one theme).
 * Ids name merged layers or sources. See docs/GLOSSARY.md and ADR 0037.
 */
export const LENSES: Record<string, { label: string; layers: string[] }> = {
  osint: {
    label: "OSINT",
    layers: [
      // airspace
      "gps-jamming",
      "airspace-warnings",
      "airspace-notices",
      "russia-airport-closures",
      "military-flights",
      "drone-incidents",
      // sea
      "ship-positions",
      "shadow-fleet",
      "chokepoint-transits",
      "merchant-ship-attacks",
      "navarea-military-warnings",
      "navigation-warnings",
      "submarine-cable-faults",
      // conflict
      "ukraine-war",
      "conflict-events",
      "ukraine-air-raid-alerts",
      "russian-equipment-losses",
      // protests, alerts, influence
      "protests",
      "poland-rcb-alerts",
      "influence-operations",
      // sanctions and travel
      "ofac-sanctions-programs",
      "travel-warnings",
      // internet
      "internet-disruptions",
      "blocked-websites",
      "tor-network",
      // crises
      "power-outages",
      "fire-hotspots",
      "copernicus-emergency-mapping",
    ],
  },
};
