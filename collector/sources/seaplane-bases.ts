import { compact, defineSource, point } from "../lib/define.ts";
import { OURAIRPORTS_REPO, ourAirportsCsv } from "./_ourairports.ts";

export default defineSource({
  id: "seaplane-bases",
  name: "Seaplane bases",
  repo: OURAIRPORTS_REPO,
  category: "infrastructure",
  theme: "flights",
  description: "A stretch of water where seaplanes take off and land.",
  color: "#35e0ff",
  license: "Unlicense",
  async collect(ctx) {
    const airports = await ourAirportsCsv(ctx, "airports.csv");
    return compact(
      airports
        .filter((a) => a.type === "seaplane_base")
        .map((a) =>
          point(a.longitude_deg, a.latitude_deg, {
            title: a.name,
            url: a.wikipedia_link || undefined,
            extra: {
              code: a.icao_code || a.iata_code || a.ident,
              city: a.municipality || null,
              country: a.iso_country,
              scheduled_service: a.scheduled_service === "yes",
            },
          }),
        ),
    );
  },
});
