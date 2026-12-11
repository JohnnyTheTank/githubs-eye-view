import { compact, defineSource, pick, point } from "../lib/define.ts";

const SARGASSUM = ["none", "low", "medium", "high"];

export default defineSource({
  id: "usvi-beach-water",
  name: "US Virgin Islands beach water quality",
  repo: "cruciandataworks/usvi-beach-water-quality",
  category: "nature",
  theme: "environment",
  description:
    "Latest enterococci bacteria count at each monitored US Virgin Islands beach, with nearby sargassum seaweed level.",
  unit: "enterococci MPN/100 mL",
  color: "#ff8fab",
  license: "unspecified",
  async collect(ctx) {
    const base = "dashboard/data";
    const [beaches, sarg] = await Promise.all([
      ctx.json<any[]>(ctx.raw(this.repo, "master", `${base}/beaches.json`)),
      ctx.json(ctx.raw(this.repo, "master", `${base}/sargassum.json`)).catch(() => undefined),
    ]);
    if (!Array.isArray(beaches)) throw new Error("beaches.json is not an array");
    return compact(
      beaches.map((b) => {
        const s = sarg?.beaches?.[b.beach_id];
        const v = typeof b.latest_enterococci === "number" ? b.latest_enterococci : undefined;
        const label =
          v !== undefined
            ? `${v} MPN/100 mL${b.latest_is_exceedance ? " (unsafe)" : ""}`
            : String(b.latest_status ?? "no data").replace(/_/g, " ");
        return point(b.longitude, b.latitude, {
          title: b.beach_name,
          value: v,
          label,
          time: b.latest_date ? `${b.latest_date}T12:00:00Z` : undefined,
          extra: {
            ...pick(b, ["island", "latest_status", "exceedance_rate_pct", "samples", "last_exceedance_date"]),
            ...(s && typeof s.latest === "number"
              ? { sargassum: SARGASSUM[s.latest] ?? String(s.latest), sargassum_date: s.latest_date }
              : {}),
          },
        });
      }),
    );
  },
});
