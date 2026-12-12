import { compact, defineSource, point } from "../lib/define.ts";

interface DxLocation {
  code?: string;
  region?: string;
  region_opt_status?: string;
  name?: string;
  aws_name?: string;
  peeringdb_id?: string | number;
  latitude?: number;
  longitude?: number;
  city?: string;
  country?: string;
}

export default defineSource({
  id: "aws-direct-connect",
  name: "AWS Direct Connect locations",
  repo: "chriselsen/dx-location-details",
  category: "infrastructure",
  theme: "internet",
  description: "A colocation facility that links private networks directly into AWS.",
  color: "#fb923c",
  license: "AWS Direct Connect / PeeringDB data; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<DxLocation[]>(
      ctx.raw(this.repo, "main", "data-structures/dx-locations-data-merged.json"),
    );
    if (!Array.isArray(rows)) throw new Error("Expected an array of AWS Direct Connect locations");
    return compact(
      rows.map((r) =>
        point(r.longitude, r.latitude, {
          title: r.name || r.aws_name || r.code || "AWS Direct Connect",
          label: r.region ?? r.code,
          key: r.code ?? r.name,
          extra: {
            code: r.code ?? null,
            aws_region: r.region ?? null,
            city: r.city ?? null,
            country: r.country ?? null,
            peeringdb_id: r.peeringdb_id ?? null,
          },
        }),
      ),
    );
  },
});
