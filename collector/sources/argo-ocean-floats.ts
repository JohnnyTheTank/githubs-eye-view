import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface ArgoFloat {
  wmo?: string;
  type?: string;
  deep?: boolean;
  dac?: string;
  platform_type?: string;
  last_lat?: number;
  last_lon?: number;
  last_date?: number;
  n_profiles?: number;
  data_url?: string;
}

/** Converts Argo numeric YYYYMMDDHHMMSS timestamp to ISO 8601. */
function argoTime(v: number | undefined): string | undefined {
  if (!v) return undefined;
  const s = String(Math.trunc(v));
  if (s.length < 14) return undefined;
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}Z`;
}

export default defineSource({
  id: "argo-ocean-floats",
  name: "Argo ocean profiling floats",
  repo: "vladsimontov/ArgoFloatData",
  category: "nature",
  theme: "ships",
  description:
    "An autonomous Argo ocean float that reported a temperature and salinity profile within the last 30 days.",
  color: "#06b6d4",
  unit: "profiles",
  license: "Argo GDAC open data (CC BY 4.0); repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    const rows = await ctx.json<ArgoFloat[]>(ctx.raw(this.repo, "main", "docs/api/floats.json"));
    if (!Array.isArray(rows)) throw new Error("Expected an array of Argo floats");
    const cutoff = new Date(Date.now() - 30 * 86_400_000);
    const cutoffNum = Number(
      cutoff
        .toISOString()
        .replace(/[-:TZ.]/g, "")
        .slice(0, 14),
    );
    const active = rows.filter((r) => (r.last_date ?? 0) >= cutoffNum);
    const chosen = sampleByKey(active, MAX_FEATURES, (r) => r.wmo ?? `${r.last_lon},${r.last_lat}`);
    return compact(
      chosen.map((r) => {
        const profiles = num(r.n_profiles);
        const kind = r.deep ? "Deep Argo" : r.type === "bgc" ? "Biogeochemical Argo" : "Core Argo";
        return point(r.last_lon, r.last_lat, {
          title: `Argo float ${r.wmo ?? "unknown"}`,
          value: profiles,
          label: profiles !== undefined ? `${kind} · ${profiles} profiles` : kind,
          time: argoTime(r.last_date),
          url: r.data_url,
          key: r.wmo,
          extra: {
            program: kind,
            platform: r.platform_type ?? null,
            data_centre: r.dac ?? null,
            profiles: profiles ?? null,
          },
        });
      }),
    );
  },
});
