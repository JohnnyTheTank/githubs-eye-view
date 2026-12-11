import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

const SYSTEMS: Record<string, string> = {
  bart: "BART (San Francisco Bay)",
  "beijing-subway": "Beijing Subway",
  cta: "Chicago L",
  "mta-maryland": "MTA Maryland (Baltimore)",
  "nyc-subway": "New York City Subway",
  "rtd-denver": "RTD Rail (Denver)",
  "sound-transit": "Sound Transit (Seattle)",
  "stuttgart-light-rail": "Stuttgart Stadtbahn",
  "tokyo-metro": "Tokyo Metro",
  "victoria-transit": "Victoria Transit (Australia)",
  wmata: "Washington Metro",
};

export default defineSource({
  id: "metro-stations-world",
  name: "Metro stations of the world",
  repo: "imjustafox/publictransit-systems",
  category: "transport",
  theme: "transit",
  description: `Every station of ${Object.keys(SYSTEMS).length} metro and light-rail networks, from a nightly refreshed catalogue.`,
  unit: "lines served",
  color: "#b99bff",
  license: "MIT",
  async collect(ctx) {
    const results = await Promise.allSettled(
      Object.entries(SYSTEMS).map(async ([id, system]) => {
        const d = await ctx.json(ctx.raw(this.repo, "main", `data/systems/${id}/stations.json`));
        return (d.stations ?? []).map((s: any): GeoFeature | undefined => {
          if (s.status && s.status !== "active") return undefined;
          const n = s.lines?.length;
          return point(s.coordinates?.lng, s.coordinates?.lat, {
            title: `${s.name} (${system})`,
            value: n,
            label: n ? `${n} line${n === 1 ? "" : "s"}` : undefined,
            extra: { system, lines: (s.lines ?? []).join(", ") || null },
          });
        });
      }),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    if (ok.length === 0) throw new Error("no station file could be loaded");
    return compact(ok.flatMap((r) => (r as PromiseFulfilledResult<(GeoFeature | undefined)[]>).value));
  },
});
