import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 10;

export default defineSource({
  id: "peru-earthquakes",
  name: "Earthquakes (Peru, IGP)",
  repo: "jcparodi-hue/earthquake3d-igp",
  category: "nature",
  theme: "hazards",
  description: "An earthquake reported by Peru's Geophysical Institute (IGP) during the past ten days.",
  unit: "magnitude",
  color: "#ff9966",
  license: "unspecified",
  async collect(ctx) {
    // igp_historico.csv is the same catalogue as igp_solo_10dias_eq3d.csv but with place names and ids.
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "docs/igp_historico.csv")));
    if (rows.length === 0 || !("datetime_utc" in rows[0])) throw new Error("unexpected CSV header");
    const cutoff = Date.now() - WINDOW_DAYS * 86_400_000;
    return compact(
      rows
        .filter((r) => Date.parse(r.datetime_utc) >= cutoff)
        .map((r) =>
          point(r.longitude, r.latitude, {
            title: r.place || "Earthquake",
            value: Number(r.magnitude),
            label: `M${r.magnitude}`,
            time: new Date(r.datetime_utc).toISOString(),
            url: r.url || undefined,
            extra: { depth_km: Number(r.depth_km), id: r.id || null },
          }),
        ),
    );
  },
});
