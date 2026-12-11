import { defineSource } from "../lib/define.ts";
import { priceGrid, type StationPrice } from "./_fuel-grid.ts";

export default defineSource({
  id: "italy-fuel-prices",
  name: "Italy fuel prices",
  repo: "stexcx/fuelmap-dati",
  category: "society",
  theme: "economy",
  description:
    "Median self-service petrol price at the Italian filling stations of an area, from the ministry's daily open data.",
  unit: "€/litre",
  color: "#ffa53f",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "snapshot.json"));
    if (!Array.isArray(d.stations)) throw new Error("snapshot.json: no stations");
    const stations: StationPrice[] = [];
    for (const s of d.stations) {
      const price = s.prices?.benzina;
      if (typeof price !== "number" || price < 0.5 || price > 4) continue;
      if (!(Date.now() - Date.parse(s.updatedAt) < 14 * 86_400_000)) continue;
      // Station names can be a sole trader's name, so only the town is used.
      const town = String(s.city ?? "")
        .toLowerCase()
        .replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());
      stations.push({ lon: s.lng, lat: s.lat, price, town, time: s.updatedAt });
    }
    if (stations.length < 3000) throw new Error(`only ${stations.length} fresh prices`);
    return priceGrid(
      stations,
      0.18,
      (p) => `€${p.toFixed(3)} petrol`,
      "https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti",
      (x) => Math.round(x * 1000) / 1000,
    );
  },
});
