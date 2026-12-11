import { compact, defineSource, point } from "../lib/define.ts";

/** A representative [lon, lat] of any geometry: the middle vertex of its first part. */
function anchor(g: any): [number, number] | undefined {
  let c = g?.coordinates;
  while (Array.isArray(c?.[0]?.[0])) c = c[0];
  if (Array.isArray(c?.[0])) c = c[Math.floor(c.length / 2)];
  return Array.isArray(c) ? [c[0], c[1]] : undefined;
}

export default defineSource({
  id: "russian-arctic-navigation-warnings",
  name: "Arctic and Baltic notices to mariners",
  repo: "havardgulldahl/navwarns",
  category: "transport",
  theme: "ships",
  description:
    "A spot named in a navigational warning in force off Russia's Arctic coast, in the Baltic or off Norway.",
  color: "#9bf6ff",
  license: "GPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "current/navwarns.geojson"));
    if (!Array.isArray(d?.features)) throw new Error("navwarns.geojson: no features");
    const now = Date.now();
    return compact(
      d.features.map((f: any) => {
        const p = f.properties ?? {};
        const message = String(p.parent_id ?? p.msg_id ?? f.id ?? "");
        // The NAVAREA broadcasts are covered by the worldwide naval warnings layer.
        if (/^(HYDRO|NAVAREA)/.test(message)) return undefined;
        if (p.cancel_date || (p.valid_until && Date.parse(p.valid_until) < now)) return undefined;
        const at = anchor(f.geometry);
        if (!at) return undefined;
        const kind = p.title || "Navigational warning";
        return point(at[0], at[1], {
          title: `${kind}: ${message.replace(/_/g, " ")}`,
          label: kind,
          time: p.valid_from ?? undefined,
          extra: { message, category: p.category ?? null },
        });
      }),
    );
  },
});
