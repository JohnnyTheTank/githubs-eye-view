import { compact, defineSource, num, point } from "../lib/define.ts";
import { OURAIRPORTS_REPO, ourAirportsCsv } from "./_ourairports.ts";

export default defineSource({
  id: "vor-beacons",
  name: "VOR radio beacons for aircraft",
  repo: OURAIRPORTS_REPO,
  category: "infrastructure",
  theme: "flights",
  description: "A VHF radio beacon (VOR, VOR-DME or VORTAC) that aircraft use to find their way.",
  color: "#ff7ad9",
  license: "Unlicense",
  cadence: "yearly",
  async collect(ctx) {
    const navaids = await ourAirportsCsv(ctx, "navaids.csv");
    return compact(
      navaids
        .filter((n) => n.type === "VOR" || n.type === "VOR-DME" || n.type === "VORTAC")
        .map((n) => {
          const khz = num(n.frequency_khz);
          return point(n.longitude_deg, n.latitude_deg, {
            title: `${n.name} ${n.type} (${n.ident})`,
            label: khz ? `${(khz / 1000).toFixed(2)} MHz` : n.ident,
            extra: {
              type: n.type,
              country: n.iso_country || null,
              airport: n.associated_airport || null,
              power: n.power || null,
            },
          });
        }),
    );
  },
});
