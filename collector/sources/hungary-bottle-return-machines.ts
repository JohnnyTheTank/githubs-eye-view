import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "hungary-bottle-return-machines",
  name: "Bottle return machines in Hungary",
  repo: "dzsinoamester/vissza-valto",
  category: "society",
  theme: "environment",
  description: "A machine where people in Hungary hand back drink bottles and cans to get their deposit.",
  color: "#80ed99",
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json<any[]>(ctx.raw(this.repo, "main", "data/repontok.json"));
    const machines = rows.filter((r) => r.type === "automata");
    if (machines.length < 1000) throw new Error(`repontok.json: only ${machines.length} machines`);
    return compact(
      machines.map((r) => {
        // A few shops are registered under the sole trader's own name ("e.v."); that name is left out.
        const soleTrader = /(^|\s)e\.?\s?v\.?(\s|$)|egyéni/i.test(r.name ?? "");
        const shop = soleTrader ? null : (r.name ?? null);
        const hours = (h?: string) => (h === "Zárva" ? "closed" : (h ?? null));
        return point(num(r.lng), num(r.lat), {
          title: shop ? `${shop}, ${r.city}` : `Bottle return machine, ${r.city}`,
          label: "takes deposit bottles and cans",
          extra: {
            address: soleTrader ? null : (r.address ?? null),
            weekdays: hours(r.hours?.h),
            saturday: hours(r.hours?.s),
            sunday: hours(r.hours?.v),
          },
        });
      }),
    );
  },
});
