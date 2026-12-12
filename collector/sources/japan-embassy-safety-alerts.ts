import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "japan-embassy-safety-alerts",
  name: "Japanese embassy safety alerts",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "security",
  description: "Safety e-mails Japanese embassies sent to their citizens in each country in the past two weeks.",
  unit: "alerts (14 days)",
  color: "#ff8fab",
  license:
    "Government of Japan Standard Terms of Use 2.0 (CC BY 4.0 compatible), source: 外務省 海外安全情報オープンデータ (Ministry of Foreign Affairs of Japan), edited by Cordon; code AGPL-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/japan.json"));
    const all = Object.values<any>(d?.notices ?? {});
    if (all.length === 0) throw new Error("japan.json: no notices");
    const newest = Math.max(...all.map((n) => Date.parse(n.at)).filter(Number.isFinite));
    const byCountry = new Map<string, any[]>();
    for (const n of all) {
      if (!n.iso || !(Date.parse(n.at) >= newest - 14 * 86_400_000)) continue;
      byCountry.set(n.iso, [...(byCountry.get(n.iso) ?? []), n]);
    }
    return compact(
      [...byCountry.entries()].map(([iso, list]) => {
        const c = ctx.gaz.country(iso);
        if (!c) return undefined;
        list.sort((a, b) => String(b.at).localeCompare(String(a.at)));
        const latest = list[0];
        return point(c.lon, c.lat, {
          title: c.name,
          value: list.length,
          label: `${list.length} alert${list.length === 1 ? "" : "s"}`,
          time: latest.at,
          url: latest.link,
          extra: { latest_subject_ja: latest.title_ja ?? null, sent_by: latest.mission_ja ?? null },
        });
      }),
    );
  },
});
