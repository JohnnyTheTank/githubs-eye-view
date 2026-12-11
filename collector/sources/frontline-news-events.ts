import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

const DAYS = 3;
const THEATRES: Record<string, string> = {
  "russia-ukraine": "Russia–Ukraine",
  "israel-gaza-lebanon": "Israel, Gaza and Lebanon",
  "us-iran": "US–Iran",
  "yemen-red-sea": "Yemen and Red Sea",
  koreas: "Korea",
  "china-taiwan": "China–Taiwan",
};
/** Kinds that are something happening; statements, diplomacy, legal and sanctions news are left out. */
const KINDS = new Set(["air", "blast", "cyber", "deploy", "drone", "ground", "mine", "missile", "naval"]);
/** Positions that are more than "somewhere in this country". */
const PRECISE = new Set(["metro", "place", "sea", "off", "area"]);

export default defineSource({
  id: "frontline-news-events",
  name: "Conflict events in the news (6 theatres)",
  repo: "WajeehK/frontline",
  category: "society",
  theme: "security",
  description:
    "A strike, drone, missile, naval or ground event of the past 3 days as one news report headlines it, in six conflict theatres, placed automatically.",
  color: "#ff7847",
  license: "MIT (repository); headlines belong to the linked outlets",
  async collect(ctx) {
    const since = Date.now() / 1000 - DAYS * 86_400;
    const stories = new Map<string, { e: any; theatre: string; reports: number }>();
    for (const [file, theatre] of Object.entries(THEATRES)) {
      const d = await ctx.json<{ events: any[] }>(ctx.raw(this.repo, "main", `data/${file}.json`));
      if (!Array.isArray(d.events)) throw new Error(`${file}.json: no events array`);
      for (const e of d.events) {
        if (!(e.ts >= since) || !KINDS.has(e.type) || !PRECISE.has(e.loc?.kind)) continue;
        // Reports of one story share a cluster id.
        const id = String(e.cid ?? e.id);
        const s = stories.get(id);
        if (s) s.reports++;
        else stories.set(id, { e, theatre, reports: 1 });
      }
    }
    const out: (GeoFeature | undefined)[] = [...stories].map(([id, { e, theatre, reports }]) =>
      point(e.loc.lon, e.loc.lat, {
        title: e.title,
        label: e.type,
        time: new Date(e.ts * 1000).toISOString(),
        url: e.url,
        key: id,
        extra: {
          status: e.confirmed ? "marked confirmed by the tracker" : "unconfirmed",
          theatre,
          place: e.loc.name,
          outlet: e.outlet ?? null,
          reports,
        },
      }),
    );
    return compact(out);
  },
});
