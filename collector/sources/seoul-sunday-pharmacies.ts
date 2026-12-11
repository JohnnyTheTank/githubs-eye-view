import { compact, defineSource, point } from "../lib/define.ts";

const hhmm = (s: string) => `${s.slice(0, 2)}:${s.slice(2, 4)}`;

export default defineSource({
  id: "seoul-sunday-pharmacies",
  name: "Seoul pharmacies open on Sundays",
  repo: "sojw/seoul-nearby",
  category: "society",
  theme: "health",
  description: "A pharmacy in Seoul whose published opening hours include Sundays.",
  color: "#5eead4",
  license: "unspecified",
  async collect(ctx) {
    const list = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/pharm.json"));
    if (!Array.isArray(list) || list.length < 1000) throw new Error("pharm.json: unexpected shape");
    // h holds Monday..Sunday and public holidays as "0900-2000", or null when closed.
    return compact(
      list
        .filter((p) => typeof p.h?.[6] === "string")
        .map((p) => {
          const [open, close] = p.h[6].split("-");
          return point(p.lng, p.lat, {
            title: p.n,
            label: `Sunday ${hhmm(open)}–${hhmm(close)}`,
            extra: { sunday_hours: `${hhmm(open)}–${hhmm(close)}`, address: p.a ?? null, phone: p.t ?? null },
          });
        }),
    );
  },
});
