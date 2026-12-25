import { compact, defineSource, point } from "../lib/define.ts";

const KINDS = ["prohibition", "restriction", "advisory"];

export default defineSource({
  id: "us-airspace-bans",
  name: "US flight bans abroad",
  repo: "metacog-osint/cordon",
  category: "transport",
  theme: "flights",
  description:
    "A country over which the FAA forbids, restricts or warns about flights by US operators (bans, notices and advisories).",
  unit: "rules in force",
  color: "#d94dff",
  license: "US Government work (public domain), source: Federal Aviation Administration (FAA); code AGPL-3.0",
  // The upstream checks every half hour and commits only when a rule changes.
  cadence: "monthly",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/faa_prn.json"));
    if (!d.sections) throw new Error("faa_prn.json: no sections");
    return compact(
      Object.values<any>(d.sections).map((s) => {
        const entries = Object.values<any>(s.entries ?? {});
        const c = ctx.gaz.country(s.iso ?? s.name);
        if (!c || !entries.length) return undefined;
        const strongest = KINDS.find((k) => entries.some((e) => e.kind === k)) ?? String(entries[0].kind ?? "notice");
        return point(c.lon, c.lat, {
          title: s.name,
          value: entries.length,
          label: strongest,
          url: "https://www.faa.gov/air_traffic/publications/us_restrictions",
          extra: {
            strongest_measure: strongest,
            rules: entries
              .map((e) => e.label)
              .join(", ")
              .slice(0, 200),
            flight_regions: [...new Set(entries.flatMap((e) => e.firs ?? []))].join(", "),
          },
        });
      }),
    );
  },
});
