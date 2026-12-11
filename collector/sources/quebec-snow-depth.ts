import { compact, defineSource, isNum, point } from "../lib/define.ts";

/** Median of the day's hourly readings, which irons out single sensor spikes. */
function depth(station: any): number | undefined {
  const xs = ((station.hours ?? []) as any[])
    .map((h) => h.s)
    .filter(isNum)
    .sort((a, b) => a - b);
  return xs.length ? xs[Math.floor(xs.length / 2)] : undefined;
}

export default defineSource({
  id: "quebec-snow-depth",
  name: "Snow on the ground in Québec",
  repo: "NTL418/windy-plugin-qc-climat",
  category: "nature",
  theme: "weather",
  description: "Snow depth at a weather station of the Québec climate monitoring network over the past day.",
  unit: "cm",
  color: "#cfe8ff",
  // The data is published by Québec's environment ministry on Données Québec under CC-BY 4.0 (see the README).
  license: "CC-BY-4.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "docs/stations.json"));
    if (!Array.isArray(d.stations)) throw new Error("stations.json: no stations");
    if (!(Date.now() - Date.parse(d.generatedAt) < 7 * 86_400_000)) throw new Error(`stale: ${d.generatedAt}`);
    const stations = (d.stations as any[]).flatMap((s) => {
      const cm = depth(s);
      return cm === undefined || cm < 0 ? [] : [{ ...s, cm }];
    });
    // A broken sensor can report metres of snow while the rest of the province has centimetres.
    const sorted = stations.map((s) => s.cm).sort((a, b) => a - b);
    const limit = Math.max(100, 3 * (sorted[Math.floor(sorted.length * 0.95)] ?? 0));
    return compact(
      stations
        .filter((s) => s.cm <= limit)
        .map((s) =>
          point(s.lon, s.lat, {
            title: s.name,
            value: s.cm,
            label: `${s.cm} cm of snow`,
            // Hours are given in Eastern Standard Time all year.
            time: `${d.windowEnd}:00-05:00`,
            url: "https://www.donneesquebec.ca/recherche/dataset/rscq-donnees-meteorologiques-horaires-recentes",
            extra: {
              max_temp_c: s.tmax ?? null,
              min_temp_c: s.tmin ?? null,
              new_snow_cm: s.snow ?? null,
              elevation_m: s.alt ?? null,
            },
          }),
        ),
    );
  },
});
