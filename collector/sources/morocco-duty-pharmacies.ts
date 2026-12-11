import { compact, defineSource, point } from "../lib/define.ts";

const BASE = ["oussamaelmir/pharmacie-garde-site", "gh-pages"] as const;

export default defineSource({
  id: "morocco-duty-pharmacies",
  name: "Pharmacies on duty in Morocco",
  repo: BASE[0],
  category: "society",
  theme: "health",
  description: "A pharmacy in a Moroccan city that is on duty (night or round the clock) right now.",
  color: "#2ee6a6",
  license: "unspecified",
  async collect(ctx) {
    const [roster, registry] = await Promise.all([
      ctx.json(ctx.raw(this.repo, BASE[1], "data/rosters/maroc.json")),
      ctx.json(ctx.raw(this.repo, BASE[1], "data/registry/pharmacies.json")),
    ]);
    if (!Array.isArray(roster?.shifts) || !Array.isArray(registry?.pharmacies)) {
      throw new Error("pharmacie-garde: unexpected shape");
    }
    const byId = new Map<string, any>(registry.pharmacies.map((p: any) => [p.id, p]));
    // Shifts that cover the moment the roster was published.
    const at = Date.parse(roster.published_at);
    const seen = new Set<string>();
    return compact(
      roster.shifts.map((s: any) => {
        if (!(Date.parse(s.start) <= at + 12 * 3_600_000 && Date.parse(s.end) > at)) return undefined;
        const p = byId.get(s.pharmacy_id);
        if (!p || seen.has(p.id)) return undefined;
        seen.add(p.id);
        return point(p.lng, p.lat, {
          title: p.name_fr ?? p.name_ar ?? "Pharmacy",
          label: s.kind === "24h" ? "open 24 hours" : `${s.kind} duty`,
          time: roster.published_at,
          extra: {
            city: p.city ?? null,
            neighbourhood: p.quartier ?? null,
            address: p.address ?? null,
            position_checked: p.pin_verified ? "yes" : "no, approximate",
          },
        });
      }),
    );
  },
});
