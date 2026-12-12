import { defineSource } from "../lib/define.ts";
import { airlinePairs, OVERHEAD_REPO, pairFeature } from "./_overhead.ts";

const LOW_COST = {
  ABY: "Air Arabia",
  AAY: "Allegiant",
  AXB: "Air India Express",
  AXM: "AirAsia",
  CEB: "Cebu Pacific",
  EJU: "easyJet Europe",
  EXS: "Jet2",
  EZY: "easyJet",
  FDB: "flydubai",
  FFT: "Frontier",
  GLO: "GOL",
  IGO: "IndiGo",
  JBU: "JetBlue",
  JST: "Jetstar",
  NKS: "Spirit",
  NSZ: "Norwegian Sweden",
  NOZ: "Norwegian",
  PGT: "Pegasus",
  RYR: "Ryanair",
  RUK: "Ryanair UK",
  SKU: "Sky Airline",
  SWA: "Southwest",
  TGW: "Scoot",
  TRA: "Transavia",
  VLG: "Vueling",
  VOI: "Volaris",
  VIV: "Viva Aerobus",
  WJA: "WestJet",
  KNE: "flynas",
  AXY: "Spring Airlines Japan",
  CQH: "Spring Airlines",
  LNI: "Lion Air",
};

export default defineSource({
  id: "low-cost-airline-routes",
  name: "Busiest low-cost airline routes",
  repo: OVERHEAD_REPO,
  category: "transport",
  theme: "flights",
  description:
    "The most frequently flown routes of budget airlines (Ryanair, easyJet, Southwest, IndiGo, AirAsia …) in the past 7 days.",
  unit: "flights per week",
  style: "line",
  color: "#3dffb4",
  license: "ODbL 1.0, contains information from adsb.lol; code MIT",
  async collect(ctx) {
    const { date, pairs } = await airlinePairs(ctx, LOW_COST);
    return pairs
      .sort((a, b) => b.flights - a.flights)
      .slice(0, 1200)
      .map((p) => pairFeature(p, date, p.flights, `${p.flights} flights a week`));
  },
});
