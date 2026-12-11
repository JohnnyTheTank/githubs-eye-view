import { compact, defineSource, point } from "../lib/define.ts";

/** UK advice names no level: avoiding all travel to a whole country is the highest, advice for parts the lowest. */
function level(statuses: string[]): number {
  if (statuses.includes("avoid_all_travel_to_whole_country")) return 4;
  if (statuses.includes("avoid_all_but_essential_travel_to_whole_country")) return 3;
  return 2;
}

export default defineSource({
  id: "uk-travel-advice",
  name: "UK travel warnings",
  repo: "metacog-osint/cordon",
  category: "society",
  theme: "security",
  description:
    "A country where the UK Foreign Office advises against travel: to parts (2), unless essential (3) or at all (4).",
  unit: "warning level 2–4",
  color: "#f43f5e",
  license: "OGL-UK-3.0",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "data/fcdo.json"));
    const list = Object.values<any>(d?.countries ?? {});
    if (list.length === 0) throw new Error("fcdo.json: no countries");
    return compact(
      list.map((a) => {
        const statuses: string[] = a.alert_status ?? [];
        const c = ctx.gaz.country(a.iso) ?? ctx.gaz.country(a.name);
        if (!c || statuses.length === 0) return undefined;
        return point(c.lon, c.lat, {
          title: a.name,
          value: level(statuses),
          label: statuses.map((s) => s.replace(/_/g, " ")).join("; "),
          time: a.updated,
          url: a.link,
          key: a.iso,
        });
      }),
    );
  },
});
