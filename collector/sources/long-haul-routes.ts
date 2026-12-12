import { defineSource } from "../lib/define.ts";
import { airlinePairs, OVERHEAD_REPO, pairFeature } from "./_overhead.ts";

const LONG_HAUL = {
  AAL: "American",
  AAR: "Asiana",
  ACA: "Air Canada",
  AFR: "Air France",
  AIC: "Air India",
  AMX: "Aeroméxico",
  ANA: "ANA",
  ANZ: "Air New Zealand",
  AVA: "Avianca",
  BAW: "British Airways",
  CAL: "China Airlines",
  CCA: "Air China",
  CES: "China Eastern",
  CPA: "Cathay Pacific",
  CSN: "China Southern",
  DAL: "Delta",
  DLH: "Lufthansa",
  ELY: "El Al",
  ETD: "Etihad",
  ETH: "Ethiopian",
  EVA: "EVA Air",
  FIN: "Finnair",
  IBE: "Iberia",
  ITY: "ITA Airways",
  JAL: "Japan Airlines",
  KAL: "Korean Air",
  KLM: "KLM",
  LAN: "LATAM",
  MAS: "Malaysia Airlines",
  PAL: "Philippine Airlines",
  QFA: "Qantas",
  QTR: "Qatar Airways",
  SAA: "South African Airways",
  SAS: "SAS",
  SIA: "Singapore Airlines",
  SVA: "Saudia",
  SWR: "Swiss",
  TAP: "TAP Air Portugal",
  THA: "Thai Airways",
  THY: "Turkish Airlines",
  UAE: "Emirates",
  UAL: "United",
  VIR: "Virgin Atlantic",
  VOZ: "Virgin Australia",
};
const MIN_KM = 8000;

export default defineSource({
  id: "long-haul-routes",
  name: "Longest nonstop flights",
  repo: OVERHEAD_REPO,
  category: "transport",
  theme: "flights",
  description: `Nonstop passenger routes longer than ${MIN_KM.toLocaleString("en-US")} km that were flown in the past 7 days.`,
  unit: "km",
  style: "line",
  color: "#c77dff",
  license: "ODbL 1.0, contains information from adsb.lol; code MIT",
  async collect(ctx) {
    const { date, pairs } = await airlinePairs(ctx, LONG_HAUL);
    return (
      pairs
        // Two or more sightings, so one-off diversions and misheard airports stay out.
        .filter((p) => p.km >= MIN_KM && p.flights >= 2)
        .sort((a, b) => b.km - a.km)
        .slice(0, 900)
        .map((p) => pairFeature(p, date, Math.round(p.km), `${Math.round(p.km).toLocaleString("en-US")} km`))
    );
  },
});
