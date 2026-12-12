import { compact, defineSource, num, point } from "../lib/define.ts";

const FILES: [country: string, path: string][] = [
  ["Sweden", "data/app/v1/live.json"],
  ["Norway", "data/app/no/v1/live.json"],
  ["Finland", "data/app/fi/v1/live.json"],
  ["Denmark", "data/app/dk/v1/live.json"],
];

export default defineSource({
  id: "nordic-road-temperatures",
  name: "Road surface temperature in the Nordics",
  repo: "Axelstar/halkvakt-karta",
  category: "transport",
  theme: "weather",
  description:
    "Temperature of the road surface right now at a road weather station in Sweden, Norway, Finland or Denmark.",
  unit: "°C road surface",
  color: "#8fd8ff",
  license:
    "Data under its sources' licences: Trafikverket (CC0), SMHI, Fintraffic (CC BY 4.0), Statens vegvesen (NLOD), © OpenStreetMap contributors (ODbL); credit: Halkvakt / Trafikverkets öppna data; code Apache-2.0",
  async collect(ctx) {
    const files = await Promise.all(
      FILES.map(async ([country, path]) => ({ country, d: await ctx.json(ctx.raw(this.repo, "main", path)) })),
    );
    return compact(
      files.flatMap(({ country, d }) =>
        (d.weather ?? []).map((w: any) => {
          const t = num(w.yta);
          if (t === undefined || t < -60 || t > 70) return undefined;
          return point(w.lon, w.lat, {
            title: `Road station ${String(w.id).replace(/^[A-Z]{2}:/, "")}, ${country}`,
            value: t,
            label: `${t} °C${w.fukt ? ", wet" : ""}`,
            time: d.generated_at,
            extra: { country, damp: w.fukt ?? null, hours_since_rain: num(w.regn_h) ?? null },
          });
        }),
      ),
    );
  },
});
