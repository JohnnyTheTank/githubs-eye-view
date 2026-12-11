import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "germany-parking",
  name: "Free parking spaces in German cities",
  repo: "defgsus/parking-data",
  category: "transport",
  theme: "transit",
  description:
    "Free spaces in car parks in German and a few neighbouring cities at the end of the latest archived day (car parks without coordinates are summed per city).",
  unit: "free spaces",
  color: "#7aa8ff",
  license: "unspecified",
  async collect(ctx) {
    const year = new Date().getUTCFullYear();
    const month = String(new Date().getUTCMonth() + 1).padStart(2, "0");
    const files = await ctx.listDir(this.repo, "master", `csv/${year}/${year}-${month}`);
    const newest = files.filter((f) => f.name.endsWith(".csv")).at(-1);
    if (!newest) throw new Error("no CSV day file");
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", newest.path)), ",");
    const meta = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "meta-data.csv")), ",");
    // One column per car park, mostly empty (only changes are written): keep the last value of each.
    const last = new Map<string, { free: number; time: string }>();
    for (const row of rows) {
      for (const [id, v] of Object.entries(row)) {
        const free = id === "timestamp" ? undefined : num(v);
        if (free !== undefined && free >= 0) last.set(id, { free, time: row.timestamp });
      }
    }
    // Only some car parks have coordinates upstream; the others are summed per city at the city centre.
    const cities = new Map<string, { free: number; lots: number; time: string }>();
    const features = meta.map((m) => {
      const x = last.get(m.place_id);
      if (!x) return undefined;
      const total = num(m.num_all);
      // Some operators publish more free spaces than the house holds.
      if (total && x.free > total * 1.1) return undefined;
      const own = point(m.longitude, m.latitude, {
        title: `${m.place_name} (${m.city_name})`,
        value: x.free,
        label: `${x.free} free${total ? ` of ${total}` : ""}`,
        time: x.time,
        url: m.place_url || m.source_web_url || undefined,
        extra: { city: m.city_name, capacity: total ?? null },
      });
      if (!own && m.city_name) {
        const c = cities.get(m.city_name) ?? { free: 0, lots: 0, time: x.time };
        c.free += x.free;
        c.lots += 1;
        if (x.time > c.time) c.time = x.time;
        cities.set(m.city_name, c);
      }
      return own;
    });
    for (const [name, c] of cities) {
      const city = ctx.gaz.city(name, "DE") ?? ctx.gaz.city(name);
      if (!city) continue;
      features.push(
        point(city.lon, city.lat, {
          title: `${name}: ${c.lots} car park${c.lots === 1 ? "" : "s"}`,
          value: c.free,
          label: `${c.free} free`,
          time: c.time,
          extra: { city: name, car_parks: c.lots },
        }),
      );
    }
    return compact(features);
  },
});
