import { defineSource } from "../lib/define.ts";
import { priceGrid, type StationPrice } from "./_fuel-grid.ts";

export default defineSource({
  id: "france-fuel-prices",
  name: "France fuel prices",
  repo: "lianazel/FuelMapPrice",
  category: "society",
  theme: "economy",
  description: "Median diesel price at the French filling stations of an area, from the government's live price feed.",
  unit: "€/litre",
  color: "#ffd23f",
  license: "Licence Ouverte 2.0, source: data.gouv.fr / donnees.roulez-eco.fr; code MIT",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("stations.json: no stations");
    const stations: StationPrice[] = [];
    for (const s of d.stations) {
      const price = s.prices?.Gazole;
      // "YYYY-MM-DD HH:MM:SS", French local time.
      const time = String(s.updated_at?.Gazole ?? "").replace(" ", "T");
      if (typeof price !== "number" || price < 0.5 || price > 4) continue;
      if (!(Date.now() - Date.parse(`${time}+01:00`) < 14 * 86_400_000)) continue;
      stations.push({ lon: s.lon, lat: s.lat, price, town: String(s.city), time: `${time}+01:00` });
    }
    if (stations.length < 1000) throw new Error(`only ${stations.length} fresh prices`);
    return priceGrid(
      stations,
      0.2,
      (p) => `€${p.toFixed(3)} diesel`,
      "https://www.prix-carburants.gouv.fr/",
      (x) => Math.round(x * 1000) / 1000,
    );
  },
});
