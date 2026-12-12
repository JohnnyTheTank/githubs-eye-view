import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface HexCell {
  h3_index?: string;
  count?: number;
  lat?: number;
  lng?: number;
}

export default defineSource({
  id: "chicago-police-helicopter",
  name: "Police helicopter activity (Chicago)",
  repo: "jjcaine/cpd-helicopter",
  category: "society",
  theme: "security",
  description:
    "An H3 grid cell over the Chicago area sized by how many telemetry points Chicago Police helicopters logged there.",
  color: "#60a5fa",
  unit: "pings",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<{ hexagons?: HexCell[] }>(ctx.raw(this.repo, "main", "site/src/data/hex-map.json"));
    if (!Array.isArray(data.hexagons)) throw new Error("Expected hexagons array in hex-map.json");
    const nonEmpty = data.hexagons.filter((h) => (num(h.count) ?? 0) > 0);
    const chosen = sampleByKey(nonEmpty, MAX_FEATURES, (h) => h.h3_index ?? `${h.lng},${h.lat}`);
    return compact(
      chosen.map((h) => {
        const count = num(h.count);
        if (count === undefined) return undefined;
        return point(h.lng, h.lat, {
          title: `CPD helicopter patrol cell`,
          value: count,
          label: `${count.toLocaleString("en-US")} pings`,
          key: h.h3_index ?? `${h.lng},${h.lat}`,
          extra: {
            h3_index: h.h3_index ?? null,
            telemetry_pings: count,
          },
        });
      }),
    );
  },
});
