import { compact, defineSource, point } from "../lib/define.ts";
import { ringCentroid } from "../lib/geo.ts";

const DAYS = 30;
const CATEGORIES: Record<string, string> = {
  air: "airspace threat",
  chemical: "chemical hazard",
  fire: "fire",
  ordnance: "unexploded ordnance",
  other: "other",
  water: "water supply",
  weather: "weather",
};

export default defineSource({
  id: "poland-rcb-alerts",
  name: "Poland government safety alerts (30 days)",
  repo: "casper-assistant-ai/alerty-pl",
  category: "society",
  theme: "security",
  description:
    "A Polish voivodeship covered by RCB text-message alerts of the Government Centre for Security in the past 30 days (drills not counted), at the voivodeship's centre.",
  unit: "alerts in 30 days",
  color: "#f43f5e",
  license: "MIT (repository); alerts from the Polish Government Centre for Security (gov.pl)",
  async collect(ctx) {
    const archive = await ctx.json<{ alerts: any[] }>(ctx.raw(this.repo, "main", "docs/data/archive.json"));
    const map = await ctx.json<{ features: any[] }>(ctx.raw(this.repo, "main", "docs/geo/poland.geojson"));
    if (!Array.isArray(archive.alerts) || !Array.isArray(map.features)) throw new Error("unexpected format");
    const centres = new Map<string, [number, number]>();
    for (const f of map.features) {
      if (f.properties?.kind !== "woj") continue;
      const g = f.geometry;
      const rings = g.type === "Polygon" ? [g.coordinates[0]] : g.coordinates.map((p: any) => p[0]);
      rings.sort((a: unknown[], b: unknown[]) => b.length - a.length);
      centres.set(f.properties.name, ringCentroid(rings[0]));
    }
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    const byRegion = new Map<string, any[]>();
    for (const a of archive.alerts) {
      if (!(a.date >= since) || a.category === "drill") continue;
      for (const v of a.voivodeships ?? []) byRegion.set(v, [...(byRegion.get(v) ?? []), a]);
    }
    return compact(
      [...byRegion].map(([region, alerts]) => {
        const c = centres.get(region);
        if (!c) return undefined;
        alerts.sort((a, b) => b.date.localeCompare(a.date));
        const kinds = new Map<string, number>();
        for (const a of alerts) {
          const k = CATEGORIES[a.category] ?? a.category;
          kinds.set(k, (kinds.get(k) ?? 0) + 1);
        }
        return point(c[0], c[1], {
          title: `${region} voivodeship`,
          value: alerts.length,
          label: `${alerts.length} alert${alerts.length === 1 ? "" : "s"}`,
          time: alerts[0].date,
          url: alerts[0].url,
          key: region,
          extra: {
            kinds: [...kinds].map(([k, n]) => `${k} ${n}`).join(", "),
            latest: alerts[0].title,
          },
        });
      }),
    );
  },
});
