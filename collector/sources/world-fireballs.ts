import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "world-fireballs",
  name: "Fireballs since 1988",
  repo: "datasets/fireballs",
  category: "nature",
  theme: "space",
  description:
    "A very bright meteor or small asteroid that exploded in the atmosphere, recorded by US government sensors since 1988, sized by its impact energy.",
  unit: "kilotons of TNT",
  color: "#ffd23f",
  license:
    "Public domain, credit: NASA/JPL Center for Near Earth Object Studies, Fireball and Bolide Data; repo unspecified",
  cadence: "weekly",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/fireballs.csv")));
    if (!rows[0] || !("impact_energy_kt" in rows[0])) throw new Error("fireballs.csv: unexpected columns");
    return compact(
      rows.map((r) => {
        // About one in six has no published location.
        if (!r.latitude || !r.longitude) return undefined;
        const kt = num(r.impact_energy_kt);
        return point(r.longitude, r.latitude, {
          title: `Fireball of ${r.datetime.slice(0, 10)}`,
          value: kt,
          label: kt === undefined ? undefined : `${kt} kt of TNT`,
          time: r.datetime,
          url: "https://cneos.jpl.nasa.gov/fireballs/",
          key: r.datetime,
          extra: { altitude_km: num(r.altitude_km) ?? null, speed_km_s: num(r.velocity_km_s) ?? null },
        });
      }),
    );
  },
});
