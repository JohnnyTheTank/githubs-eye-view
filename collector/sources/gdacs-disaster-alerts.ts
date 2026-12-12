import { compact, defineSource, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  TC: "Tropical cyclone",
  FL: "Flood",
  DR: "Drought",
  EQ: "Earthquake",
  VO: "Volcanic eruption",
  WF: "Forest fire",
};

export default defineSource({
  id: "gdacs-disaster-alerts",
  name: "GDACS disaster alerts",
  repo: "metacog-osint/elements",
  category: "nature",
  theme: "hazards",
  description:
    "A cyclone, flood or drought that the UN and EU disaster alert system GDACS listed in the last two weeks.",
  color: "#ff5d2e",
  license:
    "Reuse with attribution, source: GDACS (European Commission Joint Research Centre and UN OCHA); code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/gdacs.json"));
    if (!Array.isArray(d?.records)) throw new Error("gdacs.json: no records array");
    const since = Date.now() - 14 * 86_400_000;
    return compact(
      d.records.map((r: any) => {
        if (!r.current && !(Date.parse(r.to) >= since)) return undefined;
        const kind = KINDS[r.type] ?? r.kind ?? r.type;
        return point(r.lon, r.lat, {
          title: r.name || kind,
          label: `${kind} (${r.alert} alert)`,
          time: r.to ?? r.from,
          url: r.report,
          extra: {
            alert: r.alert ?? null,
            severity: /^Magnitude 0\b/.test(r.severity ?? "") ? null : (r.severity ?? null),
            since: String(r.from ?? "").slice(0, 10) || null,
            ongoing: Boolean(r.current),
          },
        });
      }),
    );
  },
});
