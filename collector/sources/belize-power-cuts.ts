import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "belize-power-cuts",
  name: "Power cuts in Belize",
  repo: "belize-outages/bel-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A power cut that Belize Electricity has announced for today or the coming week.",
  color: "#fff04d",
  license: "unspecified",
  async collect(ctx) {
    const [outages, places] = await Promise.all(
      ["data/outages.json", "data/areas.json"].map((f) => ctx.json(ctx.raw(this.repo, "main", f))),
    );
    if (!Array.isArray(outages.outages) || !Array.isArray(places.areas)) throw new Error("unexpected file shape");
    const byId = new Map<string, any>(places.areas.map((a: any) => [a.id, a]));
    const centres = new Map<string, any>(
      places.areas.filter((a: any) => a.is_load_center).map((a: any) => [a.name, a]),
    );
    // Dates are Belize local time, UTC-6.
    const today = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);
    return compact(
      (outages.outages as any[]).map((o) => {
        if (!(o.date >= today)) return undefined;
        // A notice names affected places, or else only the town its feeder starts from.
        const place =
          (o.area_ids ?? []).map((id: string) => byId.get(id)).find((a: any) => a?.lat) ?? centres.get(o.load_center);
        if (!place) return undefined;
        return point(place.lon, place.lat, {
          title: `${o.type === "planned" ? "Planned power cut" : "Power cut"}: ${o.district}`,
          time: `${o.date}T${o.start ?? "00:00"}:00-06:00`,
          key: o.id,
          extra: { from_to: o.start && o.end ? `${o.start}–${o.end}` : null, purpose: o.purpose ?? null },
        });
      }),
    );
  },
});
