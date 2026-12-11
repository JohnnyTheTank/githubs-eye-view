import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "turkiye-earthquakes",
  name: "Earthquakes (Türkiye, Kandilli)",
  repo: "sukruozan/turkiye-guncel-deprem-verisi",
  category: "nature",
  theme: "hazards",
  description:
    "An earthquake of magnitude 1.5 or more in and around Türkiye in the past three days, from the Kandilli Observatory.",
  unit: "magnitude",
  color: "#ff8552",
  license: "MIT",
  async collect(ctx) {
    // One CSV per month ("2026/12.csv"); at the start of a month the previous one is needed too.
    const now = Date.now();
    const cutoff = now - 3 * 86_400_000;
    const months = new Set([cutoff, now].map((t) => new Date(t).toISOString().slice(0, 7).replace("-", "/")));
    const rows = (
      await Promise.all(
        [...months].map((m) => ctx.text(ctx.raw(this.repo, "main", `${m}.csv`)).then((t) => parseCsv(t))),
      )
    ).flat();
    if (!rows.length || !("ML" in rows[0]!)) throw new Error("unexpected earthquake CSV");
    return compact(
      rows.map((r) => {
        // Local time is UTC+3.
        const time = new Date(`${r.Date?.replaceAll(".", "-")}T${r.Time}+03:00`);
        const mag = num(r.Mw) ?? num(r.ML) ?? num(r.MD);
        if (mag === undefined || mag < 1.5 || !(time.getTime() >= cutoff)) return undefined;
        const place = (r.Location ?? "").replace(/\s*(İlksel|REVIZE.*)$/i, "").trim();
        return point(r.Longitude, r.Latitude, {
          title: place || "Earthquake",
          value: mag,
          label: `M${mag}`,
          time: time.toISOString(),
          extra: { depth_km: num(r.Depth) ?? null },
        });
      }),
    );
  },
});
