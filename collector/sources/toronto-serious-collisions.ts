import { compact, defineSource, point } from "../lib/define.ts";

const DAY_MS = 86_400_000;

export default defineSource({
  id: "toronto-serious-collisions",
  name: "Serious road collisions in Toronto",
  repo: "IsaacBerman/toronto-bike-counters",
  category: "transport",
  theme: "transit",
  description:
    "A collision in the last 12 published months in which someone in Toronto was killed or seriously injured.",
  unit: "people killed or seriously injured",
  color: "#ff4d8d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{
      epoch: string;
      lastDate: string;
      users: string[];
      rows: number[][];
      places: string[];
    }>(ctx.raw(this.repo, "main", "public/vision-zero-ksi.json"), { timeoutMs: 120_000 });
    const epoch = Date.parse(d.epoch);
    const since = (Date.parse(d.lastDate) - epoch) / DAY_MS - 365;
    // One row per person: group them by collision. Ages are not taken over.
    const collisions = new Map<number, number[][]>();
    for (const r of d.rows) {
      if (r[0] <= since) continue;
      const list = collisions.get(r[8]) ?? [];
      list.push(r);
      collisions.set(r[8], list);
    }
    return compact(
      [...collisions].map(([id, people]) => {
        const [day, hour, , , , , lat, lon] = people[0];
        if (lat == null || lon == null) return undefined;
        const killed = people.filter((p) => p[2] === 1).length;
        const users = [...new Set(people.map((p) => d.users[p[3]]))];
        return point(lon / 1e5 - 80, lat / 1e5 + 43, {
          title: d.places[id] || "Collision",
          value: people.length,
          label: killed ? `${killed} killed` : `${people.length} seriously injured`,
          time: new Date(epoch + day * DAY_MS).toISOString().slice(0, 10),
          extra: {
            killed,
            seriously_injured: people.length - killed,
            road_users_hurt: users.join(", "),
            hour: hour >= 0 ? hour : null,
          },
        });
      }),
    );
  },
});
