/**
 * Sources that show the same kind of thing appear as one merged layer (ADR 0017). Every source keeps its
 * own file and collector; the build combines them. A source that is not listed here is a layer of its own.
 */
import type { Theme } from "./themes.ts";

export interface Group {
  /** Layer id; must not equal a source id. */
  id: string;
  name: string;
  theme: Theme;
  color: string;
  description: string;
  /** Source ids. With `dedupe`, earlier members win. */
  members: string[];
  /** Drop a point when an earlier member already has one this close in space and time. */
  dedupe?: { km: number; minutes: number };
}

const g = (
  id: string,
  name: string,
  theme: Theme,
  color: string,
  description: string,
  members: string,
  dedupe?: Group["dedupe"],
): Group => ({ id, name, theme, color, description, members: members.split(" "), dedupe });

export const GROUPS: Group[] = [
  // flights and airspace
  g(
    "airline-routes",
    "Airline route networks",
    "flights",
    "#c792ff",
    "Cargo, long-haul and low-cost airline routes.",
    "cargo-airline-routes long-haul-routes low-cost-airline-routes wizz-air-routes",
  ),
  g(
    "flights-at-airports",
    "Flights at selected airports",
    "flights",
    "#7fd1ff",
    "Departures and arrivals at Hong Kong, Tehran, Mauritius and Asunción.",
    "hong-kong-flights tehran-airport-flights mauritius-flights asuncion-flights",
  ),
  g(
    "airport-delays",
    "Airport delays",
    "flights",
    "#ff9d5c",
    "Delayed or closed US airports and monthly delay rates in the UK.",
    "faa-airport-delays uk-airport-delays",
  ),
  g(
    "airspace-notices",
    "Airspace notices (NOTAM)",
    "flights",
    "#ffd166",
    "Temporary notices and restrictions for pilots.",
    "russia-airspace-closures uk-airspace-notams korea-notams south-africa-notams us-flight-restrictions",
  ),
  g(
    "airspace-warnings",
    "Airspace airlines are warned off",
    "flights",
    "#ff5c5c",
    "Official warnings: conflict zones, flight bans and GPS jamming regions.",
    "easa-conflict-zones us-airspace-bans easa-gnss-regions",
  ),
  // ships
  g(
    "ship-positions",
    "Ship positions (AIS)",
    "ships",
    "#4dd8e6",
    "Cargo ships, tankers, ferries and cruise ships where they last reported.",
    "world-cargo-ships world-passenger-ships taiwan-strait-ships salish-sea-large-ships",
  ),
  // rail, road and city
  g(
    "bike-share",
    "Bike-share stations",
    "transit",
    "#9be15d",
    "Public bikes available right now.",
    "bike-share-stations dublin-bike-share luxembourg-bike-share",
  ),
  g(
    "car-parks",
    "Free parking spaces",
    "transit",
    "#6ab7ff",
    "Vacancies in car parks.",
    "singapore-car-parks hong-kong-car-parks germany-parking",
  ),
  g(
    "city-buses",
    "City buses on the road",
    "transit",
    "#ffe45e",
    "Bus and tram positions.",
    "sf-muni-vehicles ac-transit-buses",
  ),
  g(
    "road-incidents",
    "Road closures and incidents",
    "transit",
    "#ff8c42",
    "Accidents, road works, blockades and closures.",
    "queensland-traffic france-road-events bolivia-road-conditions",
  ),
  g(
    "border-waits",
    "US border waiting times",
    "transit",
    "#e6a0ff",
    "Waits for trucks, cars and pedestrians.",
    "us-border-wait-trucks us-mexico-border-wait-cars",
  ),
  // hazards
  g(
    "earthquakes",
    "Earthquakes",
    "hazards",
    "#ff6b3d",
    "Recent earthquakes from national and global agencies.",
    "chile-earthquakes italy-earthquakes peru-earthquakes indonesia-felt-earthquakes phivolcs-earthquakes yellowstone-earthquakes usgs-earthquakes sismosfera-earthquakes",
    { km: 60, minutes: 3 },
  ),
  g(
    "fire-hotspots",
    "Fire hotspots (satellite)",
    "hazards",
    "#ff3b1f",
    "Heat sources seen from space.",
    "mekong-fire-hotspots colombia-fire-hotspots myanmar-fire-activity riau-fire-hotspots",
  ),
  g(
    "wildfires",
    "Wildfires and fire call-outs",
    "hazards",
    "#ff7a00",
    "Reported fires and fire brigade call-outs.",
    "us-wildfires queensland-bushfires alagoas-fire-calls",
  ),
  g(
    "flood-warnings",
    "Flood warnings",
    "hazards",
    "#4d8dff",
    "Official flood and storm alerts.",
    "england-flood-warnings italy-flood-alerts",
  ),
  // weather and water
  g(
    "reservoirs",
    "Reservoirs and dams",
    "weather",
    "#38bdf8",
    "How full reservoirs are.",
    "spain-reservoirs japan-dams kerala-dams taiwan-reservoirs philippines-dams colombia-reservoirs brazil-city-reservoirs united-utilities-reservoirs sbc-reservoirs",
  ),
  g(
    "river-levels",
    "River and lake levels",
    "weather",
    "#2dd4bf",
    "Water levels at gauges.",
    "england-river-levels us-river-gauges fukui-river-levels nepal-river-levels kennet-river-levels amazon-river-levels rhine-water-levels dee-mersey-water-levels lake-constance-level",
  ),
  g(
    "rain-gauges",
    "Rain and weather stations",
    "weather",
    "#818cf8",
    "Measured rain and temperature.",
    "colombia-rain-stations nepal-rain-gauges sri-lanka-rain-gauges sri-lanka-weather",
  ),
  g(
    "tide-gauges",
    "Tides",
    "weather",
    "#22d3ee",
    "Tide gauges and next high tides.",
    "japan-tide-gauges ireland-tides",
  ),
  g(
    "snow",
    "Snow depth and snowpack",
    "weather",
    "#e0f2fe",
    "Snow at ski resorts and mountain stations.",
    "japan-ski-snow snotel-swe-percentile rainier-snowpack",
  ),
  // wildlife
  g(
    "bear-sightings",
    "Bear sightings",
    "wildlife",
    "#d9822b",
    "Bears seen in Japan.",
    "japan-bear-sightings fuji-bear-sightings",
  ),
  g(
    "bird-sightings",
    "Rare bird sightings",
    "wildlife",
    "#f472b6",
    "Rare birds recently reported.",
    "nyc-rare-birds neotropical-eagles california-brown-pelicans",
  ),
  g(
    "bird-hotspots",
    "Birding hotspots",
    "wildlife",
    "#fb7185",
    "Places with many bird species.",
    "rhode-island-bird-hotspots london-bird-hotspots",
  ),
  g(
    "bird-flu",
    "Bird flu (H5N1)",
    "wildlife",
    "#facc15",
    "Detections in wild birds and poultry flocks.",
    "h5n1-wild-birds-us h5n1-poultry-flocks-us",
  ),
  g(
    "trout-stocking",
    "Trout stocking",
    "wildlife",
    "#34d399",
    "Where hatchery trout are released.",
    "connecticut-trout-stocking tennessee-trout-stocking",
  ),
  g(
    "invasive-species",
    "Invasive species",
    "wildlife",
    "#a3e635",
    "Records of species that do not belong there.",
    "korea-invasive-species ann-arbor-invasive-plants",
  ),
  // environment
  g(
    "air-quality",
    "Air quality",
    "environment",
    "#a7f3d0",
    "Pollution measured or modelled at stations and cities.",
    "china-air-quality california-air-quality india-pm25-stations kashmir-air-quality sarajevo-air-quality egypt-air-quality fremont-air-quality",
  ),
  g("pollen", "Pollen", "environment", "#fde047", "Pollen forecasts.", "france-pollen us-pollen-index"),
  g(
    "land-changes",
    "Land and forest changes seen from space",
    "environment",
    "#84cc16",
    "Clearing and other changes detected by satellite.",
    "orangutan-habitat-deforestation virginia-forest-clearing natura-2000-habitat-changes taiwan-land-changes",
  ),
  g(
    "livestock-prices",
    "Livestock auction prices",
    "environment",
    "#d6b36a",
    "Cattle and goat auctions.",
    "us-cattle-auction-prices us-goat-prices",
  ),
  // energy
  g(
    "power-outages",
    "Power outages",
    "energy",
    "#ffb020",
    "Current outages and planned cuts.",
    "germany-power-outages quebec-power-outages pse-power-outages queensland-power-outages western-australia-outages bchydro-outages essential-energy-outages britain-power-cuts arizona-power-outages rocky-mountain-power-outages entergy-outages milwaukee-power-outages nova-scotia-outages xcel-colorado-outages mauritius-power-cuts ukraine-blackout-schedules",
  ),
  g(
    "ev-charging",
    "Electric car chargers",
    "energy",
    "#4ade80",
    "Charging stations, their power, prices and free plugs.",
    "turkiye-ev-chargers us-dc-fast-charger-prices singapore-ev-chargers tesla-supercharger-prices chile-ev-chargers",
  ),
  g(
    "electricity-prices",
    "Electricity prices",
    "energy",
    "#fbbf24",
    "Day-ahead and wholesale prices.",
    "eu-power-prices japan-power-prices",
  ),
  // internet
  g(
    "tor-network",
    "Tor relays",
    "internet",
    "#a78bfa",
    "Relays of the Tor network per country.",
    "tor-relays tor-relays-by-country",
  ),
  g(
    "vpn-servers",
    "VPN servers",
    "internet",
    "#60a5fa",
    "Commercial and volunteer VPN servers.",
    "mullvad-vpn-relays vpngate-relays",
  ),
  // economy
  g(
    "fuel-prices",
    "Fuel prices",
    "economy",
    "#f59e0b",
    "Petrol and diesel at stations, towns and countries.",
    "spain-fuel-prices portugal-fuel-prices uk-fuel-prices cdmx-fuel-prices iceland-fuel-prices south-tyrol-fuel-prices india-fuel-prices greece-fuel-prices world-fuel-prices",
  ),
  g(
    "parallel-exchange-rates",
    "Parallel exchange rates",
    "economy",
    "#fb923c",
    "Street rates compared with official ones.",
    "parallel-fx-gap iraq-dollar-rate",
  ),
  g(
    "tech-jobs",
    "Entry-level tech jobs",
    "economy",
    "#38d9a9",
    "Open internships and new-graduate positions.",
    "new-grad-jobs tech-internships",
  ),
  // health
  g(
    "covid-in-wastewater",
    "COVID in wastewater",
    "health",
    "#e879f9",
    "Virus traces measured in sewage.",
    "wastewater-covid germany-wastewater-covid finland-wastewater-covid nz-wastewater-covid",
  ),
  g(
    "measles",
    "Measles cases",
    "health",
    "#fb7185",
    "Reported measles cases in North America.",
    "measles-us-counties measles-north-america measles-pennsylvania",
  ),
  g("dengue", "Dengue cases", "health", "#f97316", "Dengue in Peru and Sri Lanka.", "peru-dengue sri-lanka-dengue"),
  g(
    "emergency-rooms",
    "Emergency room crowding",
    "health",
    "#f43f5e",
    "Waiting times and occupancy.",
    "quebec-er-occupancy alberta-er-wait-times",
  ),
  g(
    "us-hospital-admissions",
    "US hospital admissions (flu, COVID)",
    "health",
    "#fda4af",
    "Weekly admissions per state.",
    "us-flu-hospital-admissions us-covid-hospital-admissions",
  ),
  g(
    "restaurant-inspections",
    "Restaurant inspections",
    "health",
    "#fcd34d",
    "Health inspection results.",
    "georgia-restaurant-scores sf-restaurant-inspections",
  ),
  // conflict and safety
  g(
    "travel-warnings",
    "Government travel warnings",
    "security",
    "#f87171",
    "US advisory levels and Japanese embassy alerts.",
    "us-travel-advisories japan-embassy-safety-alerts",
  ),
  g(
    "ukraine-war",
    "War in Ukraine",
    "security",
    "#ef4444",
    "Occupied territory and reported incidents.",
    "deepstate-occupied-ukraine viina-ukraine-war-events",
  ),
];
