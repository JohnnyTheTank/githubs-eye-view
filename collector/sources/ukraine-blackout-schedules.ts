import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

/** Region id → [lon, lat] of the regional capital. */
const CAPITALS: Record<string, [number, number]> = {
  "cherkaska-oblast": [32.06, 49.44],
  "chernihivska-oblast": [31.29, 51.5],
  "chernivetska-oblast": [25.94, 48.29],
  "dnipro-cek": [35.05, 48.46],
  "dnipropetrovska-oblast": [34.98, 48.52],
  "donetska-oblast": [37.58, 48.73],
  "ivano-frankivska-oblast": [24.71, 48.92],
  "kharkivska-oblast": [36.23, 49.99],
  "khersonska-oblast": [32.62, 46.64],
  "khmelnytska-oblast": [26.98, 49.42],
  "kirovohradska-oblast": [32.26, 48.51],
  "kyiv-city": [30.52, 50.45],
  kyiv: [30.52, 50.45],
  "kyivska-oblast": [30.11, 49.8],
  "luhanska-oblast": [38.49, 48.95],
  "lvivska-oblast": [24.03, 49.84],
  "mykolaivska-oblast": [31.99, 46.98],
  "odeska-oblast": [30.73, 46.48],
  "poltavska-oblast": [34.55, 49.59],
  "rivnenska-oblast": [26.25, 50.62],
  "sumska-oblast": [34.8, 50.91],
  "ternopilska-oblast": [25.59, 49.55],
  "vinnytska-oblast": [28.47, 49.23],
  "volynska-oblast": [25.33, 50.75],
  "zakarpatska-oblast": [22.29, 48.62],
  "zaporizka-oblast": [35.14, 47.84],
  "zhytomyrska-oblast": [28.66, 50.25],
};

export default defineSource({
  id: "ukraine-blackout-schedules",
  name: "Ukraine rolling blackout schedules",
  repo: "termit-uanic/wattlo-data",
  category: "infrastructure",
  theme: "energy",
  description:
    "Average hours without power that today's published rolling-blackout schedule gives a Ukrainian region (one dot per region).",
  unit: "hours without power today",
  color: "#4dd2ff",
  license:
    "Schedules from public sources: YASNO, DTEK, the regional power companies and bezsvitla.com.ua (link required); code MIT",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "data/v1/index.json"));
    if (!Array.isArray(index.regions)) throw new Error("index.json: no regions");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv" }).format(new Date());
    const out: (GeoFeature | undefined)[] = [];
    let fresh = 0;
    for (const r of index.regions as any[]) {
      const c = CAPITALS[r.region];
      if (!c) continue;
      const d = await ctx.json(ctx.raw(this.repo, "main", `data/v1/regions/${r.region}.json`));
      // Today's schedule, or the newest one published.
      const days = Object.keys(d.days ?? {}).sort();
      const day = days.includes(today) ? today : days.at(-1);
      if (!day || Date.parse(today) - Date.parse(day) > 2 * 86_400_000) continue;
      fresh++;
      const queues = Object.values(d.days[day] as Record<string, string>);
      if (!queues.length) continue;
      // 48 half hours per queue: "1" power off, "2" may be off.
      const hours = (ch: string) => queues.reduce((n, q) => n + (q.split(ch).length - 1), 0) / queues.length / 2;
      const off = Math.round(hours("1") * 10) / 10;
      out.push(
        point(c[0], c[1], {
          title: r.name?.en ?? r.region,
          value: off,
          label: `${off} h without power`,
          time: d.updatedAt,
          extra: {
            day,
            may_be_off_hours: Math.round(hours("2") * 10) / 10,
            queues: queues.length,
            schedule_source: d.source ?? null,
          },
        }),
      );
    }
    if (!fresh) throw new Error("no recent schedule in any region");
    return compact(out);
  },
});
