import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface OsmNode {
  id?: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
}

export default defineSource({
  id: "world-lighthouses",
  name: "Lighthouses and sea beacons",
  repo: "watmildon/lighthouse-map-libre",
  category: "transport",
  theme: "ships",
  description: "A lighthouse or major lit maritime beacon mapped in OpenStreetMap, with its light range and pattern.",
  color: "#fde047",
  unit: "nautical miles",
  license: "OpenStreetMap (ODbL); repo MIT",
  cadence: "weekly",
  async collect(ctx) {
    const data = await ctx.json<{ elements?: OsmNode[] }>(ctx.raw(this.repo, "main", "data-reduced.json"));
    const elements = data.elements;
    if (!Array.isArray(elements)) throw new Error("Expected elements array in lighthouse data");
    // Prefer lighthouses and named lit beacons so the 8,000 cap highlights major maritime lights.
    const notable = elements.filter((e) => {
      const t = e.tags;
      if (!t) return false;
      const sm = t["seamark:type"];
      if (sm === "lighthouse") return true;
      return Boolean(t.name && (t["seamark:light:range"] || t["seamark:light:character"]));
    });
    const chosen = sampleByKey(notable, MAX_FEATURES, (e) => String(e.id ?? `${e.lon},${e.lat}`));
    return compact(
      chosen.map((e) => {
        const t = e.tags ?? {};
        const range = num(t["seamark:light:range"]);
        const colour = t["seamark:light:colour"];
        const char = t["seamark:light:character"];
        const parts = [char, colour, range !== undefined ? `${range} NM` : undefined].filter(Boolean);
        return point(e.lon, e.lat, {
          title: t.name || t["seamark:name"] || "Lighthouse",
          value: range,
          label: parts.join(" · ") || t["seamark:type"] || undefined,
          key: e.id !== undefined ? String(e.id) : undefined,
          extra: {
            seamark_type: t["seamark:type"] ?? null,
            character: char ?? null,
            colour: colour ?? null,
            range_nm: range ?? null,
            height_m: num(t["seamark:light:height"]) ?? null,
          },
        });
      }),
    );
  },
});
