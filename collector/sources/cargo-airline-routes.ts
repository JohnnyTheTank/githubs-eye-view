import { defineSource } from "../lib/define.ts";
import { airlinePairs, OVERHEAD_REPO, pairFeature } from "./_overhead.ts";

const CARGO = {
  ABW: "AirBridgeCargo",
  ABX: "ABX Air",
  AHK: "Air Hong Kong",
  ATN: "Air Transport International",
  BCS: "European Air Transport",
  BOX: "AeroLogic",
  CAO: "Air China Cargo",
  CKK: "China Cargo Airlines",
  CKS: "Kalitta Air",
  CLX: "Cargolux",
  DHK: "DHL Air UK",
  FDX: "FedEx",
  GEC: "Lufthansa Cargo",
  GTI: "Atlas Air",
  ICV: "Cargolux Italia",
  MPH: "Martinair",
  NCA: "Nippon Cargo Airlines",
  PAC: "Polar Air Cargo",
  TAY: "ASL Airlines Belgium",
  UPS: "UPS Airlines",
  WGN: "Western Global",
  CSS: "SF Airlines",
  YZR: "Suparna Airlines",
};

export default defineSource({
  id: "cargo-airline-routes",
  name: "Cargo airline routes",
  repo: OVERHEAD_REPO,
  category: "transport",
  theme: "flights",
  description:
    "Nonstop routes flown by freight airlines (FedEx, UPS, Cargolux, DHL …) in the past 7 days, as heard by ADS-B receivers.",
  unit: "flights per week",
  style: "line",
  color: "#ffb000",
  license: "ODbL 1.0, contains information from adsb.lol; code MIT",
  async collect(ctx) {
    const { date, pairs } = await airlinePairs(ctx, CARGO);
    return pairs
      .filter((p) => p.flights >= 3)
      .sort((a, b) => b.flights - a.flights)
      .slice(0, 1200)
      .map((p) => pairFeature(p, date, p.flights, `${p.flights} flights a week`));
  },
});
