import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 7;

/** OpenSanctions dataset ids start with the issuing country or body. */
const ISSUERS: Record<string, string> = {
  au: "Australia",
  ca: "Canada",
  ch: "Switzerland",
  eu: "EU",
  gb: "UK",
  jp: "Japan",
  nz: "New Zealand",
  ua: "Ukraine",
  un: "UN",
  us: "US",
};

export default defineSource({
  id: "sanctioned-tankers-ais",
  name: "Sanctioned tankers heard on AIS (7 days)",
  repo: "xavierndavis-creator/shadow-fleet-tracker",
  category: "transport",
  theme: "ships",
  description:
    "Where a tanker on an official sanctions list was last heard on AIS in the past 7 days; a position is what the ship broadcast and can be falsified.",
  color: "#ff2f92",
  license:
    "MIT (repository); AIS from aisstream.io and Fintraffic Digitraffic (CC BY 4.0), sanctions lists from OpenSanctions (CC BY-NC 4.0)",
  async collect(ctx) {
    const d = await ctx.json<{ vessels: Record<string, any> }>(ctx.raw(this.repo, "main", "data/positions.json"));
    if (!d.vessels || typeof d.vessels !== "object") throw new Error("positions.json: no vessels");
    const since = Date.now() - DAYS * 86_400_000;
    return compact(
      Object.entries(d.vessels).map(([imo, v]) => {
        const last = v.track?.at(-1);
        if (!last || !(Date.parse(last.t) >= since)) return undefined;
        const by = [...new Set((v.sanctioned_by ?? []).map((s: string) => ISSUERS[s.slice(0, 2)]).filter(Boolean))];
        return point(last.lon, last.lat, {
          title: v.list_name || v.name_broadcast || `IMO ${imo}`,
          label: v.destination ? `to ${v.destination}` : undefined,
          time: last.t,
          url: v.mmsi ? `https://www.vesselfinder.com/vessels/details/${v.mmsi}` : undefined,
          key: imo,
          extra: {
            imo,
            sanctioned_by: by.join(", ") || null,
            name_broadcast: v.name_broadcast ?? null,
            destination_broadcast: v.destination ?? null,
          },
        });
      }),
    );
  },
});
