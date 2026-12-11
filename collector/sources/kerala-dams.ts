import { compact, defineSource, num, point } from "../lib/define.ts";

/** "10.12.2026" → ISO date. */
function isoDate(v: unknown): string | undefined {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(v ?? ""));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export default defineSource({
  id: "kerala-dams",
  name: "Dam storage in Kerala",
  repo: "amith-vp/Kerala-Dam-Water-Levels",
  category: "infrastructure",
  theme: "weather",
  description: "How full a hydropower or irrigation dam in Kerala, India, is according to the latest daily bulletin.",
  unit: "% of storage",
  color: "#3ad7ff",
  license: "unspecified",
  async collect(ctx) {
    const files = await Promise.all(
      ["live.json", "irrigation_live.json"].map((f) => ctx.json(ctx.raw(this.repo, "main", f))),
    );
    return compact(
      files.flatMap((d, i) => {
        if (!Array.isArray(d?.dams)) throw new Error("dam file has no dams array");
        return d.dams.map((dam: any) => {
          const row = dam.data?.[0];
          const pct = num(String(row?.storagePercentage ?? "").replace("%", ""));
          if (!row || pct === undefined) return undefined;
          return point(dam.longitude, dam.latitude, {
            title: `${dam.name} dam`,
            value: pct,
            label: `${pct}% full`,
            time: isoDate(row.date),
            extra: {
              operator: i === 0 ? "KSEB (hydropower)" : "Irrigation department",
              water_level: num(row.waterLevel) ?? null,
              full_reservoir_level: num(dam.FRL) ?? null,
              red_alert_level: num(dam.redLevel) ?? null,
              rainfall_mm: num(row.rainfall) ?? null,
            },
          });
        });
      }),
    );
  },
});
