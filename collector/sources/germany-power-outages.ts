import { compact, defineSource, pick, point } from "../lib/define.ts";

/** `type` in the störungsauskunft.de feed. */
const KIND: Record<number, string> = { 1: "Unplanned outage", 2: "Planned outage", 5: "Outage" };

/** "12/09/2026 06:59:00" (US order, German local time) → Date. */
function usDate(s: string | null | undefined): Date | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})/.exec(s ?? "");
  if (!m) return undefined;
  return new Date(`${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}:${m[6]}+01:00`);
}

export default defineSource({
  id: "germany-power-outages",
  name: "Power outages in Germany",
  repo: "TobiX/flat-stoerungen",
  category: "infrastructure",
  theme: "energy",
  description:
    "A power cut reported by a German grid operator to störungsauskunft.de in the last three days, or one still ongoing.",
  color: "#ffe14d",
  license: "0BSD",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/strom.json"));
    if (!Array.isArray(rows)) throw new Error("strom.json: expected an array");
    const cutoff = Date.now() - 3 * 86_400_000;
    // Some outages are never closed in the feed; an "ongoing" one older than a month is stale.
    const staleCutoff = Date.now() - 30 * 86_400_000;
    return compact(
      rows.map((r) => {
        const start = usDate(r.dateStart);
        const ongoing = r.isFixed === false;
        if (!start || start.getTime() < (ongoing ? staleCutoff : cutoff)) return undefined;
        // Planned works can be announced years ahead; skip those not started yet.
        if (start && start.getTime() > Date.now() + 86_400_000) return undefined;
        const [lon, lat] = String(r.coordinates ?? "").split(",");
        const kind = KIND[r.type] ?? "Outage";
        return point(lon, lat, {
          title: [r.postalCode, r.city, r.district].filter(Boolean).join(" "),
          label: ongoing ? `${kind} (ongoing)` : `${kind} (fixed)`,
          time: start?.toISOString(),
          url: "https://xn--strungsauskunft-9sb.de/",
          extra: pick(
            {
              kind,
              status: ongoing ? "ongoing" : "fixed",
              operator: r.operatorName,
              start: start?.toISOString(),
              expected_end: usDate(r.dateEnd)?.toISOString(),
              info: r.liveInfo,
            },
            ["kind", "status", "operator", "start", "expected_end", "info"],
          ),
        });
      }),
    );
  },
});
