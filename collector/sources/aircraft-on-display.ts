import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "aircraft-on-display",
  name: "Old aircraft on display",
  repo: "watmildon/DecomissionedAircraftMap",
  category: "society",
  theme: "culture",
  description: "A retired aircraft that stands on a plinth, in a park or at a museum, as mapped in OpenStreetMap.",
  color: "#8fd3ff",
  license: "ODbL 1.0, © OpenStreetMap contributors; repo Unlicense",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "aircraft.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("aircraft.geojson: no features");
    return compact(
      fc.features.map((f: any) => {
        const p = f.properties ?? {};
        const model = p["aircraft:type"] || p.model;
        const title = p["name:en"] || p.name || [p.manufacturer, model].filter(Boolean).join(" ");
        return point(f.geometry?.coordinates?.[0], f.geometry?.coordinates?.[1], {
          title: title || "Aircraft on display",
          label: model && model !== title ? model : undefined,
          url: p["@id"] ? `https://www.openstreetmap.org/${p["@id"]}` : undefined,
          key: p["@id"],
          extra: pick({ manufacturer: p.manufacturer, on_display_since: p.start_date, registration: p.ref }, [
            "manufacturer",
            "on_display_since",
            "registration",
          ]),
        });
      }),
    );
  },
});
