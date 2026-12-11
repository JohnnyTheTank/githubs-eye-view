import { compact, defineSource, point } from "../lib/define.ts";

/** A few days between emptyings is normal; from this many on a container counts as overdue. */
const MIN_DAYS = 4;

export default defineSource({
  id: "montevideo-overdue-bins",
  name: "Montevideo bins waiting for collection",
  repo: "matof12/basura-cero-mvd",
  category: "infrastructure",
  theme: "culture",
  description: "A street waste container in Montevideo that has not been emptied for four days or more.",
  unit: "days",
  color: "#d4a373",
  // The repository states DAG-UY (Uruguay's open government data licence) for the city's data.
  license: "unspecified",
  async collect(ctx) {
    const rows = await ctx.json(ctx.raw(this.repo, "main", "apps/web/public/data/containers.json"));
    if (!Array.isArray(rows) || !rows.length) throw new Error("containers.json: not a list");
    const date = String(rows[0].dateData).slice(0, 10);
    if (!(Date.now() - Date.parse(`${date}T00:00:00-03:00`) < 4 * 86_400_000))
      throw new Error("containers.json is stale");
    return compact(
      rows.map((r: any) => {
        const days = r.daysWithoutLift;
        if (typeof days !== "number" || days < MIN_DAYS) return undefined;
        return point(r.long, r.lat, {
          title: `Container ${r.position} on circuit ${r.circuitCode}`,
          value: days,
          label: `${days} days`,
          time: `${date}T00:00:00-03:00`,
          url: "https://basuracero.vercel.app",
        });
      }),
    );
  },
});
