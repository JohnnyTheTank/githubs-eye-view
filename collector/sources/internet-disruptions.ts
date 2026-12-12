import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Event kinds in the Blackout feed that describe a country's internet being down or censored. */
const KINDS: Record<string, string> = {
  outage: "IODA outage signal",
  "radar-outage": "Cloudflare Radar outage",
  "radar-anomaly": "Cloudflare Radar traffic anomaly",
  netblocks: "NetBlocks report",
  ooni: "OONI censorship measurements",
};

export default defineSource({
  id: "internet-disruptions",
  name: "Internet outages & censorship",
  repo: "metacog-osint/blackout",
  category: "infrastructure",
  theme: "internet",
  description:
    "Countries with an open internet outage or censorship signal right now (IODA, Cloudflare Radar, NetBlocks, OONI), one dot per country.",
  unit: "open signals",
  color: "#ff3b3b",
  license:
    "Non-commercial: Cloudflare Radar (CC BY-NC 4.0), OONI (CC BY-NC-SA 4.0); IODA, Georgia Tech (no licence stated); NetBlocks (© NetBlocks, only country and date used); code AGPL-3.0",
  async collect(ctx) {
    // history/state.json holds every event that is still open; history/log/… only has the day's changes.
    const state = await ctx.json(ctx.raw(this.repo, "main", "history/state.json"));
    if (!state.open || typeof state.open !== "object") throw new Error("state.json has no open events");
    const byCountry = new Map<string, { titles: string[]; kinds: Set<string>; anomaly: boolean; last: string }>();
    for (const [id, ev] of Object.entries(state.open as Record<string, any>)) {
      const kind = id.split(":")[1];
      if (!KINDS[kind]) continue;
      const p = ev.item?.properties ?? {};
      const cc: string | undefined = p.countries?.[0];
      if (!cc) continue;
      const g = byCountry.get(cc) ?? { titles: [], kinds: new Set(), anomaly: false, last: "" };
      g.titles.push(p.title ?? KINDS[kind]);
      g.kinds.add(KINDS[kind]);
      if ((p.tier ?? ev.peak_tier) === "anomaly") g.anomaly = true;
      const seen = ev.last_seen ?? p.data_as_of ?? "";
      if (seen > g.last) g.last = seen;
      byCountry.set(cc, g);
    }
    const out: (GeoFeature | undefined)[] = [];
    for (const [cc, g] of byCountry) {
      const c = ctx.gaz.country(cc);
      if (!c) continue;
      out.push(
        point(c.lon, c.lat, {
          title: g.titles[0],
          value: g.titles.length,
          label: `${g.titles.length} open signal${g.titles.length === 1 ? "" : "s"}${g.anomaly ? " · anomaly" : ""}`,
          time: g.last || undefined,
          extra: {
            country: c.name,
            sources: [...g.kinds].join(", "),
            tier: g.anomaly ? "anomaly" : "routine",
            ...(g.titles.length > 1 ? { other_signals: g.titles.slice(1).join(" | ") } : {}),
          },
        }),
      );
    }
    return compact(out);
  },
});
