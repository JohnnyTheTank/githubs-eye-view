import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, MAX_FEATURES, num, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

interface PotholeRow {
  sr_number?: string;
  status?: string;
  created_date?: string;
  zip_code?: string;
  community_area?: string;
  latitude?: string;
  longitude?: string;
}

export default defineSource({
  id: "chicago-potholes",
  name: "Pothole reports (Chicago 311)",
  repo: "Clairevdh/chicago-pothole-tracker",
  category: "infrastructure",
  theme: "culture",
  description:
    "A pothole reported to Chicago 311 in the past 30 days (position rounded to about 100 m; street addresses omitted).",
  color: "#f59e0b",
  license: "City of Chicago Data Portal; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const csv = await ctx.text(ctx.raw(this.repo, "main", "backup.csv"));
    const rows = parseCsv<PotholeRow>(csv);
    const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const recent = rows.filter((r) => (r.created_date ?? "") >= cutoff);
    const chosen = sampleByKey(recent, MAX_FEATURES, (r) => r.sr_number ?? `${r.longitude},${r.latitude}`);
    // Drop street_address and round coordinates to ~100 m (ADR 0008).
    return compact(
      chosen.map((r) => {
        const lon = num(r.longitude);
        const lat = num(r.latitude);
        if (lon === undefined || lat === undefined) return undefined;
        return point(Math.round(lon * 1000) / 1000, Math.round(lat * 1000) / 1000, {
          title: `Pothole report (${r.status || "Open"})`,
          label: r.status || undefined,
          time: r.created_date ? `${r.created_date.slice(0, 19)}Z` : undefined,
          key: r.sr_number,
          extra: {
            status: r.status ?? null,
            community_area: r.community_area ?? null,
            zip_code: r.zip_code ?? null,
          },
        });
      }),
    );
  },
});
