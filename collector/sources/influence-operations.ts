import { compact, defineSource, point } from "../lib/define.ts";

const DAYS = 365;

export default defineSource({
  id: "influence-operations",
  name: "Disclosed influence operations by target",
  repo: "metacog-osint/undertow",
  category: "society",
  theme: "security",
  description:
    "A country that publicly reported online influence operations name as a target (reports of the past year, read by machine), at the country's centre.",
  unit: "operations",
  color: "#c084fc",
  license:
    "Facts under the terms of the publishers of each report (Google, EEAS, DFRLab: non-commercial use with credit, CheckFirst, Meta and others); code AGPL-3.0",
  async collect(ctx) {
    const state = await ctx.json(ctx.raw(this.repo, "main", "history/state.json"));
    if (!state.open || typeof state.open !== "object") throw new Error("state.json has no open items");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString();
    const targets = new Map<string, { name: string; last: string; url?: string }[]>();
    for (const ev of Object.values(state.open as Record<string, any>)) {
      const p = ev.item?.properties;
      const a = p?.activity;
      if (!a?.operation_name || !(a.last_report >= since)) continue;
      const op = { name: a.operation_name, last: a.last_report, url: a.report_links?.[0]?.url };
      for (const cc of p.countries ?? []) targets.set(cc, [...(targets.get(cc) ?? []), op]);
    }
    return compact(
      [...targets].map(([cc, ops]) => {
        const c = ctx.gaz.country(cc);
        if (!c) return undefined;
        ops.sort((a, b) => b.last.localeCompare(a.last));
        const names = [...new Set(ops.map((o) => o.name))];
        return point(c.lon, c.lat, {
          title: `Named as a target: ${c.name}`,
          value: names.length,
          label: `${names.length} operation${names.length === 1 ? "" : "s"}`,
          time: ops[0].last,
          url: ops[0].url,
          key: cc,
          extra: { operations: names.slice(0, 8).join(", ") },
        });
      }),
    );
  },
});
