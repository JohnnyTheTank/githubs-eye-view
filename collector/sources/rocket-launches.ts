import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";

export default defineSource({
  id: "rocket-launches",
  name: "Upcoming rocket launches",
  repo: "ivanfurlan1/data-satarg",
  category: "transport",
  theme: "space",
  description: "Launch pads with a rocket launch scheduled in the coming weeks, and what flies next.",
  unit: "scheduled launches",
  color: "#ff9d00",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "launches/next-launches.json"));
    if (!Array.isArray(d.results)) throw new Error("next-launches.json: no results");
    const now = Date.now();
    const pads = new Map<string, { lon: number; lat: number; pad: any; launches: any[] }>();
    for (const l of d.results) {
      const c = validLonLat(l.pad?.longitude, l.pad?.latitude);
      if (!c || !(Date.parse(l.net) > now - 86_400_000)) continue;
      const key = `${c[0].toFixed(3)},${c[1].toFixed(3)}`;
      const p = pads.get(key) ?? { lon: c[0], lat: c[1], pad: l.pad, launches: [] };
      p.launches.push(l);
      pads.set(key, p);
    }
    if (!pads.size) throw new Error("next-launches.json: nothing upcoming");
    const out: GeoFeature[] = [];
    for (const p of pads.values()) {
      p.launches.sort((a, b) => a.net.localeCompare(b.net));
      const next = p.launches[0];
      out.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lon, p.lat] },
        properties: {
          title: `${p.pad.name}, ${String(p.pad.location?.name ?? "").split(",")[0]}`,
          value: p.launches.length,
          label: `${p.launches.length} launch${p.launches.length === 1 ? "" : "es"}`,
          time: next.net,
          url: p.pad.map_url ?? undefined,
          extra: {
            next: next.name,
            provider: next.launch_service_provider?.name ?? null,
            status: next.status?.name ?? null,
            after_that: p.launches
              .slice(1, 4)
              .map((l) => `${l.net.slice(0, 10)} ${l.name}`)
              .join("; ")
              .slice(0, 200),
          },
        },
      });
    }
    return out;
  },
});
