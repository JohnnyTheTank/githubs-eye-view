import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 30;
const COUNTIES = ["fulton", "cobb", "cherokee"];

export default defineSource({
  id: "georgia-restaurant-scores",
  name: "Atlanta-area restaurant health scores",
  repo: "acklenx/healthmap",
  category: "society",
  theme: "health",
  description:
    "Restaurants in Fulton, Cobb and Cherokee counties (Georgia, USA) scored by a health inspector in the past 30 days.",
  unit: "inspection score (100 = best)",
  color: "#b9fbc0",
  license: "unspecified",
  async collect(ctx) {
    const lists = await Promise.all(
      COUNTIES.map((c) => ctx.json<any[]>(ctx.raw(this.repo, "main", `web/public/places/${c}.json`))),
    );
    const all = lists.flat();
    // "l" is the latest inspection: [date, score, inspection id].
    const newest = all.reduce((m, r) => (r.l?.[0] > m ? r.l[0] : m), "");
    if (!newest) throw new Error("places/*.json: no inspections");
    const since = new Date(Date.parse(newest) - DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      all.map((r) => {
        const [date, score] = r.l ?? [];
        if (!date || date < since || typeof score !== "number") return undefined;
        return point(r.x, r.y, {
          title: r.n,
          value: score,
          label: `${score}/100`,
          time: date,
          extra: { county: r.o ?? null, previous_score: r.pv ?? null },
        });
      }),
    );
  },
});
