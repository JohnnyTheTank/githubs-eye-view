import { compact, defineSource, point } from "../lib/define.ts";

const CLASS_NAMES = [
  "none",
  "abnormally dry",
  "moderate drought",
  "severe drought",
  "extreme drought",
  "exceptional drought",
];

export default defineSource({
  id: "us-drought-counties",
  name: "US Drought Monitor by county",
  repo: "sustainable-fsa/usdm-counties",
  category: "nature",
  theme: "weather",
  description:
    "Every US county currently abnormally dry or in drought (D0–D4) in the latest weekly US Drought Monitor map.",
  unit: "drought class (1 = D0 … 5 = D4)",
  color: "#e9a23b",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "usdm-counties.json"), { maxBytes: 60_000_000 });
    if (d.schema !== "usdm-max-class/1" || !Array.isArray(d.series)) throw new Error(`unknown schema ${d.schema}`);
    const classes: string[] = d.classes; // ["None","D0",…,"D4"]
    const weeks: number = d.weeks;
    const week = new Date(Date.parse(`${d.week0}T12:00:00Z`) + (weeks - 1) * 7 * 86_400_000).toISOString();
    return compact(
      d.counties.map((fips: string, i: number) => {
        const s: string = d.series[i] ?? "";
        const idx = Number(s[weeks - 1] ?? s[s.length - 1]);
        if (!Number.isFinite(idx) || idx < 1) return undefined; // 0 = no drought
        const c = ctx.gaz.usCounty(fips);
        if (!c) return undefined;
        const cls = classes[idx] ?? `class ${idx}`;
        return point(c.lon, c.lat, {
          title: `${d.county_names?.[i] ?? c.name}, ${d.state_names?.[i] ?? c.state}`,
          value: idx,
          label: `${cls} · ${CLASS_NAMES[idx] ?? ""}`,
          time: week,
          extra: { fips, drought_class: cls },
        });
      }),
    );
  },
});
