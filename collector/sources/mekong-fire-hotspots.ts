import { compact, defineSource, num, point } from "../lib/define.ts";

const COUNTRY: Record<string, string> = { THA: "Thailand", MMR: "Myanmar", LAO: "Laos", KHM: "Cambodia" };
const LANDCOVER_KEYS = ["forest", "cropland", "shrub_grass"];

export default defineSource({
  id: "mekong-fire-hotspots",
  name: "Fire hotspots in mainland Southeast Asia",
  repo: "piyaster11/thailand-pm25-watch",
  category: "nature",
  theme: "hazards",
  description: "A fire seen by satellite in Thailand, Myanmar, Laos or Cambodia in the past 24 hours.",
  unit: "MW fire radiative power",
  color: "#ff7a1a",
  license: "unspecified",
  async collect(ctx) {
    const [d, summary] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/hotspots.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/summary.json")),
    ]);
    if (!Array.isArray(d?.rows) || !d.fields?.includes("in24h")) throw new Error("hotspots.json changed shape");
    const built = new Date(summary.built_utc);
    const col = Object.fromEntries(d.fields.map((f: string, i: number) => [f, i]));
    return compact(
      d.rows
        .filter((r: any[]) => r[col.in24h] === 1)
        .map((r: any[]) => {
          // "12-07 16:06" is Bangkok time (UTC+7) without a year.
          const m = /^(\d\d)-(\d\d) (\d\d:\d\d)$/.exec(String(r[col.time_bkk]));
          let time: string | undefined;
          if (m) {
            const year = built.getUTCFullYear() - (Number(m[1]) > built.getUTCMonth() + 2 ? 1 : 0);
            time = new Date(`${year}-${m[1]}-${m[2]}T${m[3]}:00+07:00`).toISOString();
          }
          const frp = num(r[col.frp]);
          const cover = r[col.landcover];
          return point(r[col.lon], r[col.lat], {
            title: `Fire in ${r[col.adm1] || COUNTRY[r[col.iso]] || r[col.iso]}`,
            value: frp,
            label: frp === undefined ? undefined : `${frp} MW`,
            time,
            extra: {
              country: COUNTRY[r[col.iso]] ?? r[col.iso],
              land_cover: LANDCOVER_KEYS.includes(cover) ? cover.replace("_", " / ") : cover || null,
              protected_area: r[col.protected_area] || null,
            },
          });
        }),
    );
  },
});
