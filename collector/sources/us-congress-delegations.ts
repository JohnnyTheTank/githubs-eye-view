import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-congress-delegations",
  name: "US Congress party split by state",
  repo: "unitedstates/congress-legislators",
  category: "society",
  theme: "culture",
  description: "How each state's seats in the sitting US Senate and House are divided between the parties.",
  unit: "% of the state's members who are Democrats",
  color: "#4361ee",
  license: "CC0-1.0",
  async collect(ctx) {
    const members = await ctx.json(ctx.raw(this.repo, "gh-pages", "legislators-current.json"));
    if (!Array.isArray(members) || members.length < 400) throw new Error("legislators-current.json: unexpected format");
    const states = new Map<string, { dem: number; rep: number; other: number; senate: string[]; house: number }>();
    // Only party counts are kept; member names are not copied.
    for (const m of members) {
      const term = m.terms?.[m.terms.length - 1];
      if (!term?.state) continue;
      const s = states.get(term.state) ?? { dem: 0, rep: 0, other: 0, senate: [], house: 0 };
      if (term.party === "Democrat") s.dem++;
      else if (term.party === "Republican") s.rep++;
      else s.other++;
      if (term.type === "sen") s.senate.push(String(term.party)[0]);
      else s.house++;
      states.set(term.state, s);
    }
    return compact(
      [...states.entries()].map(([abbr, s]) => {
        const state = ctx.gaz.usState(abbr);
        if (!state) return undefined;
        const total = s.dem + s.rep + s.other;
        return point(state.lon, state.lat, {
          title: state.name,
          value: Math.round((s.dem / total) * 100),
          label: `${s.dem} D · ${s.rep} R${s.other ? ` · ${s.other} other` : ""}`,
          extra: { senators: s.senate.sort().join(" + ") || null, house_members: s.house },
        });
      }),
    );
  },
});
