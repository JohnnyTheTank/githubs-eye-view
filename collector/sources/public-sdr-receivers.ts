import { compact, defineSource, point } from "../lib/define.ts";

interface SdrEntry {
  mode?: string;
  id?: string;
  lat?: number;
  lon?: number;
  comment?: string;
  url?: string;
}

const FEEDS = [
  { path: "docs/kiwisdr.json", kind: "KiwiSDR" },
  { path: "docs/openwebrx.json", kind: "OpenWebRX" },
  { path: "docs/websdr.json", kind: "WebSDR" },
] as const;

export default defineSource({
  id: "public-sdr-receivers",
  name: "Public radio receivers (SDR)",
  repo: "ltiisidii/sdr-list-2",
  category: "infrastructure",
  theme: "internet",
  description: "A public software-defined radio receiver (KiwiSDR, OpenWebRX or WebSDR) reachable online.",
  color: "#38bdf8",
  license: "unspecified",
  cadence: "daily",
  async collect(ctx) {
    const lists = await Promise.all(
      FEEDS.map(async (f) => ({
        kind: f.kind,
        rows: await ctx.json<SdrEntry[]>(ctx.raw(this.repo, "main", f.path)),
      })),
    );
    const seen = new Set<string>();
    const out = [];
    for (const { kind, rows } of lists) {
      if (!Array.isArray(rows)) continue;
      for (const r of rows) {
        const key = `${kind}:${r.id ?? `${r.lat},${r.lon}`}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const title = (r.comment || r.id || kind).trim().slice(0, 140);
        out.push(
          point(r.lon, r.lat, {
            title,
            label: r.mode || kind,
            url: typeof r.url === "string" && /^https?:\/\//.test(r.url) ? r.url : undefined,
            key,
            extra: {
              network: r.mode || kind,
              host: r.id ?? null,
            },
          }),
        );
      }
    }
    return compact(out);
  },
});
