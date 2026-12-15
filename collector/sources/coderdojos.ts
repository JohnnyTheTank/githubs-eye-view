import { compact, defineSource, point } from "../lib/define.ts";

interface DojoFeature {
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: { description?: string };
}

function parseDojoHtml(html: string): { title: string; url?: string } {
  const linkMatch = html.match(/href=['"](https?:\/\/[^'"]+)['"]/i);
  const plain = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return {
    title: plain.slice(0, 120) || "CoderDojo",
    url: linkMatch?.[1],
  };
}

export default defineSource({
  id: "coderdojos",
  name: "CoderDojo youth coding clubs",
  repo: "coderdojo-japan/map.coderdojo.jp",
  category: "society",
  theme: "culture",
  description: "A free volunteer-led CoderDojo programming club for young people.",
  color: "#38bdf8",
  license: "MIT",
  cadence: "daily",
  async collect(ctx) {
    const fc = await ctx.json<{ features?: DojoFeature[] }>(ctx.raw(this.repo, "main", "dojos.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("Expected features array in dojos.geojson");
    return compact(
      fc.features.map((f, i) => {
        if (f.geometry?.type !== "Point") return undefined;
        const [lon, lat] = f.geometry.coordinates ?? [];
        const { title, url } = parseDojoHtml(f.properties?.description ?? "");
        return point(lon, lat, {
          title,
          url,
          key: `${lon},${lat}:${title || i}`,
        });
      }),
    );
  },
});
