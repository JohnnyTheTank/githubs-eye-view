import { compact, defineSource, point } from "../lib/define.ts";

/** spots.json uses French country names. */
const COUNTRY_EN: Record<string, string> = {
  Albanie: "Albania",
  Allemagne: "Germany",
  Belgique: "Belgium",
  Bulgarie: "Bulgaria",
  Chypre: "Cyprus",
  Croatie: "Croatia",
  Danemark: "Denmark",
  Espagne: "Spain",
  Estonie: "Estonia",
  Finlande: "Finland",
  Grèce: "Greece",
  Irlande: "Ireland",
  Islande: "Iceland",
  Italie: "Italy",
  Lettonie: "Latvia",
  Lituanie: "Lithuania",
  Malte: "Malta",
  Monténégro: "Montenegro",
  Norvège: "Norway",
  "Pays-Bas": "Netherlands",
  Pologne: "Poland",
  Roumanie: "Romania",
  "Royaume-Uni": "United Kingdom",
  Slovénie: "Slovenia",
  Suède: "Sweden",
  "Îles Féroé": "Faroe Islands",
  Turquie: "Turkey",
};

export default defineSource({
  id: "europe-sea-temperature",
  name: "Sea temperature at European beaches",
  repo: "YoamFarges/tempeau",
  category: "nature",
  theme: "weather",
  description:
    "Yesterday's sea-surface temperature off a European beach or seaside town, from NOAA Coral Reef Watch satellite data.",
  unit: "°C",
  color: "#2ec4ff",
  license: "unspecified",
  async collect(ctx) {
    const [spots, pixels, sst] = await Promise.all([
      ctx.json<any[]>(ctx.raw(this.repo, "main", "data/spots.json")),
      // spot id → satellite pixel key used in sst.json
      ctx.json<Record<string, string>>(ctx.raw(this.repo, "main", "data/crw-cells.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/sst.json"), { maxBytes: 60_000_000 }),
    ]);
    if (!Array.isArray(spots) || !sst?.cells) throw new Error("unexpected tempeau file format");
    return compact(
      spots.map((s) => {
        const daily = sst.cells[pixels[s.id] ?? s.cell]?.daily;
        const last = Array.isArray(daily) ? daily[daily.length - 1] : undefined;
        if (!last || typeof last[1] !== "number") return undefined;
        const weekAgo = daily.length > 7 ? daily[daily.length - 8][1] : undefined;
        return point(s.lon, s.lat, {
          title: s.name,
          value: last[1],
          label: `${last[1].toFixed(1)} °C`,
          time: last[0],
          extra: {
            country: COUNTRY_EN[s.country] ?? s.country,
            region: s.region ?? null,
            sea: s.sea ?? null,
            change_7d: typeof weekAgo === "number" ? Math.round((last[1] - weekAgo) * 10) / 10 : null,
          },
        });
      }),
    );
  },
});
