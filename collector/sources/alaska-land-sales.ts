import { compact, defineSource, point } from "../lib/define.ts";

interface LandSale {
  /** "File: ADL 231500 | Status: ACTIVE (50) | Type: MATERIAL SALE SITE (560)" */
  summary?: string;
  source?: string;
  sourceUrl?: string;
  articleUrl?: string;
  lat?: number | null;
  lng?: number | null;
}

/** One field of the summary, without the department's code number at the end. */
function field(summary: string | undefined, name: string): string | undefined {
  const text = new RegExp(`(?:^|\\| )${name}: ([^|]+)`).exec(summary ?? "")?.[1];
  return text?.replace(/\s*\(\d+\)\s*$/, "").trim() || undefined;
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/**
 * What a sale is called on the map: its kind and its file number, never the customer, who is often a private person
 * (ADR 0008). Also used to clean the archives (`scripts/scrub-land-sales.ts`).
 */
export function saleName(summary: string | undefined): { title: string; key: string } | undefined {
  const file = field(summary, "File");
  if (!file) return undefined;
  return { title: `${sentence(field(summary, "Type") ?? "Resource sale")}, file ${file}`, key: file };
}

export default defineSource({
  id: "alaska-land-sales",
  name: "State land and resource sales (Alaska)",
  repo: "alaskaintel/alaskaintel-json",
  category: "society",
  theme: "economy",
  description: "A land or natural-resource sale notice published by the Alaska Department of Natural Resources.",
  color: "#fb923c",
  license: "Alaska Department of Natural Resources public records; repo unspecified",
  cadence: "daily",
  async collect(ctx) {
    // The branch "main" is an abandoned copy of April 2026; the pipelines write to "master".
    const rows = await ctx.json<LandSale[]>(ctx.raw(this.repo, "master", "data/land_sales/latest_landsales.json"));
    if (!Array.isArray(rows)) throw new Error("Expected array in latest_landsales.json");
    return compact(
      rows.map((r) => {
        // The record's own title is the customer, so it is not read. Its timestamp is when the pipeline saw the
        // record, not the date of the sale.
        const name = saleName(r.summary);
        if (!name) return undefined;
        const status = field(r.summary, "Status")?.toLowerCase();
        const url = r.sourceUrl || r.articleUrl;
        return point(r.lng, r.lat, {
          ...name,
          label: status,
          url: url && /^https?:\/\//.test(url) ? url : undefined,
          extra: { status: status ?? null, source: r.source ?? null },
        });
      }),
    );
  },
});
