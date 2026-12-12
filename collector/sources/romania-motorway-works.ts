import { compact, defineSource, type GeoFeature, num } from "../lib/define.ts";

const REPO = "ficlad/harta-autostrazi";

export default defineSource({
  id: "romania-motorway-works",
  name: "Motorways being built in Romania",
  repo: REPO,
  category: "infrastructure",
  theme: "transit",
  description:
    "A section of motorway or express road in Romania that is being built or tendered, with how far the works are.",
  unit: "% built",
  color: "#ffb703",
  style: "line",
  license: "Routes: CESTRIN and © OpenStreetMap contributors (ODbL); repository MIT",
  async collect(ctx) {
    const [script, live, geo] = await Promise.all([
      ctx.text(ctx.raw(REPO, "main", "src/data.js")),
      ctx.json<{ lastRun: string; lots: Record<string, any> }>(ctx.raw(REPO, "main", "live.json")),
      ctx.json<{ lots: Record<string, { p: [number, number][][] }> }>(ctx.raw(REPO, "main", "src/geo-lots.json")),
    ]);
    // The section list is a JavaScript file with one object literal per line; it is read as text, never run.
    const rows = script.split("\n").filter((l) => l.startsWith("{id:'"));
    if (rows.length < 30) throw new Error(`data.js: only ${rows.length} sections`);
    const features = rows.map((line): GeoFeature | undefined => {
      const text = (key: string) => new RegExp(`[{,]${key}:'((?:[^'\\\\]|\\\\.)*)'`).exec(line)?.[1];
      const id = text("id") ?? "";
      const lines = geo.lots[id]?.p?.filter((l) => l.length > 1);
      if (!lines?.length) return undefined;
      const building = text("status") === "c";
      const progress = live.lots[id]?.progress;
      const pct = building ? num(progress?.p) : undefined;
      const km = num(/,km:([\d.]+)/.exec(line)?.[1]);
      return {
        type: "Feature",
        geometry: { type: "MultiLineString", coordinates: lines },
        properties: {
          title: text("name") ?? id,
          value: pct,
          label: building ? (pct === undefined ? "under construction" : `${pct}% built`) : "being tendered",
          time: live.lastRun,
          url: "https://github.com/ficlad/harta-autostrazi",
          extra: {
            road: text("road") ?? null,
            length_km: km ?? null,
            expected: text("term") ?? null,
            progress_as_of: (pct !== undefined && progress?.d) || null,
          },
        },
      };
    });
    return compact(features);
  },
});
