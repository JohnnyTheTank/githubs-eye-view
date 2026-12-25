import { defineSource, type GeoFeature } from "../lib/define.ts";

export default defineSource({
  id: "mardi-gras-parades",
  name: "Mardi Gras parade routes, Gulf Coast",
  repo: "BirchDesignLab/mardiGrasMambo",
  category: "society",
  theme: "culture",
  description: "The route of a coming Mardi Gras parade in Mississippi, Louisiana or Alabama, with its date.",
  style: "line",
  color: "#b5179e",
  license: "Routes ODbL, © OpenStreetMap contributors; parade dates from the organisers' and cities' pages; code MIT",
  async collect(ctx) {
    // One folder per region; edition.json names them, state by state.
    const { states } = await ctx.json<{ states?: { regions?: string[] }[] }>(
      ctx.raw(this.repo, "main", "data/edition.json"),
    );
    const regions = (states ?? []).flatMap((s) => s.regions ?? []);
    if (!regions.length) throw new Error("edition.json: no regions");
    const files = await Promise.all(
      regions.map((r) => ctx.json<{ events?: any[] }>(ctx.raw(this.repo, "main", `data/regions/${r}/events.json`))),
    );
    const events = files.flatMap((f) => f.events ?? []);
    if (events.length < 50) throw new Error("events.json: unexpected shape");
    const today = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    // Several parades share one route, so each route is drawn once and lists its parades.
    const routes = new Map<
      string,
      { date: string; time: string | null; status: string; name: string; town: string }[]
    >();
    for (const p of events) {
      if (!p.route?.group) continue;
      // A postponed parade has no date; a cancelled one keeps the day it would have rolled.
      const next = Object.values<any>(p.seasons ?? {})
        .flatMap((s) => s.runs ?? [])
        .filter((r) => r.date >= today && r.state !== "cancelled")
        .sort((x, y) => x.date.localeCompare(y.date))[0];
      if (!next) continue;
      const list = routes.get(p.route.group) ?? [];
      list.push({ date: next.date, time: next.time, status: next.evidence, name: p.name, town: p.place });
      routes.set(p.route.group, list);
    }
    const traced = new Set((await ctx.listDir(this.repo, "main", "data/routes")).map((f) => f.name));
    const features: GeoFeature[] = [];
    for (const [group, parades] of routes) {
      if (!traced.has(`${group}.geojson`)) continue;
      const route = await ctx.json(ctx.raw(this.repo, "main", `data/routes/${group}.geojson`));
      const geometry = route.type === "FeatureCollection" ? route.features?.[0]?.geometry : route.geometry;
      if (geometry?.type !== "LineString" && geometry?.type !== "MultiLineString") continue;
      parades.sort((a, b) => a.date.localeCompare(b.date));
      const first = parades[0];
      features.push({
        type: "Feature",
        geometry,
        properties: {
          title: parades.length === 1 ? first.name : `${first.town}: ${parades.length} parades`,
          label: first.date,
          extra: {
            town: first.town,
            parades: parades
              .slice(0, 8)
              .map((p) => `${p.date.slice(5)} ${p.name}${p.time ? ` ${p.time}` : ""}`)
              .join(" · "),
            first_date: first.status,
          },
        },
      });
    }
    return features;
  },
});
