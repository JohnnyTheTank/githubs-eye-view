import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-forage-drought-counties",
  name: "Drought aid for grazing (US counties)",
  repo: "sustainable-fsa/fsa-lfp-eligibility-web",
  category: "nature",
  theme: "environment",
  description:
    "A US county where drought has qualified livestock producers for federal forage payments in this programme year.",
  unit: "months of payment",
  color: "#e9a23b",
  license:
    "CC0-1.0 (processed) and US public domain (raw), credit: USDA Farm Service Agency, curated by R. Kyle Bocinsky, Montana Climate Office; code MIT",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "fsa-lfp-eligibility-web.csv")), ",");
    if (!rows[0] || !("Payment Factor" in rows[0]) || !("Program Year" in rows[0])) {
      throw new Error("LFP: unexpected columns");
    }
    const year = Math.max(...rows.map((r) => num(r["Program Year"]) ?? 0));
    const counties = new Map<string, { months: number; since: string; pastures: Set<string> }>();
    let stamp = "";
    for (const r of rows) {
      if (num(r["Program Year"]) !== year) continue;
      const fips = `${r["FIPS State Code"]}${r["FIPS County Code"]}`;
      const months = num(r["Payment Factor"]);
      if (!months) continue;
      if (r.file_datestamp > stamp) stamp = r.file_datestamp;
      const since = r["Date of Qualifying Drought"];
      const c = counties.get(fips) ?? { months: 0, since, pastures: new Set<string>() };
      c.months = Math.max(c.months, months);
      if (since < c.since) c.since = since;
      c.pastures.add(r["Pasture Type"]);
      counties.set(fips, c);
    }
    return compact(
      [...counties].map(([fips, c]) => {
        const county = ctx.gaz.usCounty(fips);
        if (!county) return undefined;
        return point(county.lon, county.lat, {
          title: `${county.name}, ${county.state}`,
          value: c.months,
          label: `up to ${c.months} month${c.months === 1 ? "" : "s"} of payments`,
          time: stamp,
          extra: {
            programme_year: year,
            first_qualified: c.since,
            pasture_types: [...c.pastures].slice(0, 6).join(", "),
          },
        });
      }),
    );
  },
});
