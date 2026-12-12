import { defineSource } from "../lib/define.ts";
import { punSites } from "./_pun-chargers.ts";

export default defineSource({
  id: "sicily-ev-chargers",
  name: "Electric car chargers in Sicily",
  repo: "PalermoHub/evcharginglogsicilia",
  category: "infrastructure",
  theme: "energy",
  description:
    "A public charging site for electric cars in Sicily with the number of plugs free right now (national platform PUN).",
  unit: "free charging points",
  color: "#86ff3d",
  license:
    "Treated as CC BY 4.0 (AgID's reading; the publisher declares no licence), source: GSE — Piattaforma Unica Nazionale (PUN); code WTFPL",
  collect(ctx) {
    return punSites(ctx, this.repo);
  },
});
