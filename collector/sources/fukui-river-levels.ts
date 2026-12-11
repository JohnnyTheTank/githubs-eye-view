import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

/** Geo3x3 code ("E913873569978769") → cell centre [lon, lat]. See https://geo3x3.com. */
function geo3x3(code: string): [number, number] | undefined {
  if (!/^[EW][1-9]+$/.test(code)) return undefined;
  let unit = 180;
  let lon = 0;
  let lat = 0;
  for (const ch of code.slice(1)) {
    const c = Number(ch) - 1;
    unit /= 3;
    lon += (c % 3) * unit;
    lat += Math.floor(c / 3) * unit;
  }
  return [lon + unit / 2 - (code[0] === "W" ? 180 : 0), lat + unit / 2 - 90];
}

export default defineSource({
  id: "fukui-river-levels",
  name: "River levels in Fukui (Japan)",
  repo: "code4fukui/waterlevel_fukui",
  category: "nature",
  theme: "weather",
  description: "Latest water level at a river gauge in Japan's Fukui Prefecture.",
  unit: "m",
  color: "#5eead4",
  license: "MIT",
  async collect(ctx) {
    const sensors = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "sensors.csv")));
    if (!sensors.length || !("geo3x3" in sensors[0])) throw new Error("unexpected sensors.csv header");
    const jstDay = (back: number) =>
      new Date(Date.now() + 9 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);
    const latest = new Map<string, { m: number; time: string }>();
    // The oldest day first, so newer readings overwrite it.
    for (let back = 2; back >= 0; back--) {
      let text: string;
      try {
        text = await ctx.text(ctx.raw(this.repo, "main", `data/${jstDay(back)}.csv`));
      } catch (e) {
        if (String(e).includes("404")) continue;
        throw e;
      }
      for (const r of parseCsv(text)) {
        const m = num(r.河川水位);
        const prev = latest.get(r.id);
        if (m !== undefined && (!prev || prev.time <= r.日時)) latest.set(r.id, { m, time: r.日時 });
      }
    }
    if (!latest.size) throw new Error("no readings in the past three days");
    return compact(
      sensors.map((s) => {
        const r = latest.get(s.id);
        const xy = geo3x3(s.geo3x3);
        if (!r || !xy) return undefined;
        const flood = num(s.はん濫危険水位);
        return point(xy[0], xy[1], {
          title: `${s.観測所名} (${s.河川名})`,
          // Dam gauges report metres above sea level; those would dwarf the river gauges, so they get no size.
          value: r.m < 50 ? r.m : undefined,
          label: `${r.m} m`,
          time: `${r.time}:00+09:00`,
          extra: {
            river: s.河川名 || null,
            managed_by: s.管理者名 || null,
            flood_danger_level_m: flood ?? null,
            caution_level_m: num(s.はん濫注意水位) ?? null,
          },
        });
      }),
    );
  },
});
