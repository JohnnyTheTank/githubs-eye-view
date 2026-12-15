import { compact, defineSource, num, point } from "../lib/define.ts";

interface AisVessel {
  mmsi?: number | string;
  name?: string;
  lat?: number;
  lon?: number;
  sog?: number;
  cog?: number;
  type?: string | null;
  destination?: string | null;
  zone?: string | null;
  time?: string;
}

export default defineSource({
  id: "chokepoint-ais-vessels",
  name: "Ships at maritime chokepoints (AIS)",
  repo: "xworking88111-source/global-iron",
  category: "transport",
  theme: "ships",
  description: "A vessel heard on AIS near a major global shipping chokepoint (Panama, Suez, Malacca and others).",
  color: "#4dd8e6",
  unit: "knots",
  license: "AISStream data; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const data = await ctx.json<{ collected_at?: string; vessels?: AisVessel[] }>(
      ctx.raw(this.repo, "main", "data/cache/ais_snapshot.json"),
    );
    if (!Array.isArray(data.vessels)) throw new Error("Expected vessels array in ais_snapshot.json");
    return compact(
      data.vessels.map((v) => {
        const sog = num(v.sog);
        const name = (v.name || "").trim() || `MMSI ${v.mmsi ?? "unknown"}`;
        return point(v.lon, v.lat, {
          title: name,
          value: sog,
          label: sog !== undefined ? `${sog.toFixed(1)} kn` : (v.zone ?? undefined),
          time: data.collected_at,
          key: v.mmsi !== undefined ? String(v.mmsi) : undefined,
          extra: {
            mmsi: v.mmsi ?? null,
            zone: v.zone ?? null,
            ship_type: v.type ?? null,
            destination: v.destination ?? null,
            course_deg: num(v.cog) ?? null,
          },
        });
      }),
    );
  },
});
