import { compact, defineSource, pick, point } from "../lib/define.ts";

const STATES = ["UT", "ID", "WY"];

export default defineSource({
  id: "rocky-mountain-power-outages",
  name: "Rocky Mountain Power outages",
  repo: "richardsondev/rmp-outages",
  category: "infrastructure",
  theme: "energy",
  description: "A current power outage on the Rocky Mountain Power grid in Utah, Idaho or Wyoming.",
  unit: "customers out",
  color: "#ffd60a",
  license: "unspecified",
  async collect(ctx) {
    const lists = await Promise.all(
      STATES.map(async (st) => {
        const d = await ctx.json(ctx.raw(this.repo, "master", `maplist${st}.json`));
        if (!Array.isArray(d?.outages)) throw new Error(`maplist${st}.json: no outages array`);
        return d.outages.map((o: any) => ({ ...o, state: st }));
      }),
    );
    return compact(
      lists.flat().map((o: any) =>
        point(o.longitude, o.latitude, {
          title: `Power outage (${o.state} ${o.zip ?? ""})`.replace(" )", ")"),
          value: typeof o.custOut === "number" ? o.custOut : undefined,
          label: typeof o.custOut === "number" ? `${o.custOut} customers` : undefined,
          extra: pick(o, ["cause", "crewStatus", "etr", "reported", "icon"]),
        }),
      ),
    );
  },
});
