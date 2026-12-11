import { compact, defineSource, point } from "../lib/define.ts";

const PARALLEL = 20;

export default defineSource({
  id: "police-camera-registries",
  name: "Police camera-sharing programmes",
  repo: "pmocek/scrape-axon-communityconnect",
  category: "society",
  theme: "security",
  description:
    "US places where police ask residents and businesses to register or share cameras (Axon Community Connect).",
  unit: "registered cameras",
  color: "#00a6fb",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "fusus-portals.geojson"));
    if (!Array.isArray(fc?.features)) throw new Error("fusus-portals.geojson: no features");
    const stats: any[] = [];
    for (let i = 0; i < fc.features.length; i += PARALLEL) {
      stats.push(
        ...(await Promise.all(
          fc.features.slice(i, i + PARALLEL).map(async (f: any) => {
            try {
              const text = await ctx.text(ctx.raw(this.repo, "main", `data/${f.properties.id}/stats.jsonl`));
              const lines = text.trim().split("\n");
              return JSON.parse(lines[lines.length - 1]);
            } catch {
              // Not every portal has published statistics.
              return undefined;
            }
          }),
        )),
      );
    }
    return compact(
      fc.features.map((f: any, i: number) => {
        const p = f.properties;
        const s = stats[i];
        const registered = s?.totalRegisteredCameras;
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: `${p.title} (${p.city}, ${p.state})`,
          value: registered,
          label: registered === undefined ? undefined : `${registered} registered`,
          url: p.url,
          extra: {
            shared_live_cameras: s?.totalIntegratedCameras ?? null,
            police_owned_cameras: s?.totalOwnedCameras ?? null,
          },
        });
      }),
    );
  },
});
