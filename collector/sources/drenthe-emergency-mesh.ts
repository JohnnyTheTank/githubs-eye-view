import { compact, defineSource, num, point } from "../lib/define.ts";

interface MeshNode {
  short_id?: string;
  last_seen?: string;
  type?: string;
  location?: { latitude?: number; longitude?: number };
}

export default defineSource({
  id: "drenthe-emergency-mesh",
  name: "Emergency mesh radio (Drenthe)",
  repo: "Hackerspace-drenthe/www.drenthenoodnetwerk.nl",
  category: "infrastructure",
  theme: "internet",
  description:
    "An off-grid MeshCore emergency radio node heard in the northern Netherlands (position rounded to about 1 km).",
  color: "#22d3ee",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<MeshNode[]>(ctx.raw(this.repo, "main", "data/mc-radar/companions.json"));
    if (!Array.isArray(rows)) throw new Error("Expected an array of mesh radio nodes");
    // Drop operator names and public keys, and round coordinates to ~1 km (ADR 0008).
    return compact(
      rows.map((r, i) => {
        const lon = num(r.location?.longitude);
        const lat = num(r.location?.latitude);
        if (lon === undefined || lat === undefined) return undefined;
        const rLon = Math.round(lon * 100) / 100;
        const rLat = Math.round(lat * 100) / 100;
        const id = r.short_id || String(i);
        return point(rLon, rLat, {
          title: `Mesh node ${id}`,
          label: r.type || "MeshCore",
          time: r.last_seen,
          key: id,
          extra: {
            role: r.type ?? null,
          },
        });
      }),
    );
  },
});
