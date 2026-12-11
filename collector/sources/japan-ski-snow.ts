import { compact, defineSource, num, point } from "../lib/define.ts";

/** The source's `depth_kind`: what the depth figure is based on. */
const BASIS: Record<string, string> = { resort: "reported by the resort", est: "estimate" };

export default defineSource({
  id: "japan-ski-snow",
  name: "Snow depth at ski resorts (Japan)",
  repo: "evancho/japan-snow",
  category: "nature",
  theme: "weather",
  description: "Snow depth at a Japanese ski resort, as reported by the resort or estimated from weather data.",
  unit: "cm",
  color: "#cfe8ff",
  license: "unspecified",
  async collect(ctx) {
    const [list, now] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/resorts.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/conditions.json")),
    ]);
    if (!Array.isArray(list?.resorts) || !now?.resorts) throw new Error("unexpected file format");
    return compact(
      list.resorts.map((r: any) => {
        const c = now.resorts[r.id];
        const depth = num(c?.depth);
        if (depth === undefined) return undefined;
        return point(r.lon, r.lat, {
          title: r.en || r.ja,
          value: depth,
          label: `${depth} cm`,
          time: now.obs_time,
          extra: {
            name_ja: r.ja ?? null,
            prefecture: r.pref ?? null,
            basis: BASIS[c.depth_kind] ?? c.depth_kind ?? null,
            new_snow_24h_cm: num(c.d24) ?? null,
            temperature_c: num(c.temp) ?? null,
            forecast_3_days_cm: num(c.fc3) ?? null,
          },
        });
      }),
    );
  },
});
