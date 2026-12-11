import { compact, defineSource, num, point } from "../lib/define.ts";
import { OURAIRPORTS_REPO, ourAirportsCsv } from "./_ourairports.ts";

export default defineSource({
  id: "major-airports",
  name: "Major airports and their longest runway",
  repo: OURAIRPORTS_REPO,
  category: "infrastructure",
  theme: "flights",
  description:
    "A large airport with scheduled passenger service; the size shows the length of its longest open runway.",
  unit: "m of runway",
  color: "#b9a4ff",
  license: "Unlicense",
  async collect(ctx) {
    const [airports, runways] = await Promise.all([
      ourAirportsCsv(ctx, "airports.csv"),
      ourAirportsCsv(ctx, "runways.csv"),
    ]);
    const longest = new Map<string, { feet: number; count: number }>();
    for (const r of runways) {
      if (r.closed === "1") continue;
      const x = longest.get(r.airport_ref) ?? { feet: 0, count: 0 };
      x.count += 1;
      x.feet = Math.max(x.feet, num(r.length_ft) ?? 0);
      longest.set(r.airport_ref, x);
    }
    return compact(
      airports
        .filter((a) => a.type === "large_airport" && a.scheduled_service === "yes")
        .map((a) => {
          const rw = longest.get(a.id);
          const metres = rw?.feet ? Math.round(rw.feet * 0.3048) : undefined;
          const elevation = num(a.elevation_ft);
          return point(a.longitude_deg, a.latitude_deg, {
            title: a.name,
            value: metres,
            label: metres ? `${metres} m runway` : a.iata_code || a.ident,
            url: a.wikipedia_link || undefined,
            extra: {
              iata: a.iata_code || null,
              icao: a.icao_code || a.ident,
              city: a.municipality || null,
              country: a.iso_country,
              open_runways: rw?.count ?? null,
              elevation_m: elevation !== undefined ? Math.round(elevation * 0.3048) : null,
            },
          });
        }),
    );
  },
});
