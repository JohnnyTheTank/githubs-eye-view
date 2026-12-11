import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "us-high-tides",
  name: "Next high tides in the US",
  repo: "Mottalib-10M/usatidechart.com",
  category: "nature",
  theme: "weather",
  description: "The next predicted high water at a US coastal tide station (NOAA predictions).",
  unit: "ft",
  color: "#38e1ff",
  license: "unspecified",
  cadence: "yearly",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "src/data/stations.json"));
    if (!Array.isArray(d?.stations)) throw new Error("stations.json has no stations array");
    const now = Date.now();
    const read = async (s: any) => {
      // The key is "state/place"; events are [minutes since 1970, height in feet, 1 = high water].
      let p: any;
      try {
        p = await ctx.json(ctx.raw(this.repo, "main", `public/data/${s.key}.json`));
      } catch (e) {
        if (String(e).includes("404")) return undefined;
        throw e;
      }
      const next = (high: number) => p.events?.find((e: number[]) => e[2] === high && e[0] * 60_000 >= now);
      const high = next(1);
      if (!high) return undefined;
      const low = next(0);
      const iso = (e: number[]) => new Date(e[0] * 60_000).toISOString();
      return point(s.lng, s.lat, {
        title: s.place,
        value: high[1],
        label: `High tide ${iso(high).slice(11, 16)} UTC`,
        time: iso(high),
        extra: {
          next_high_water_ft: high[1],
          next_low_water_utc: low ? iso(low).slice(0, 16).replace("T", " ") : null,
          next_low_water_ft: low ? low[1] : null,
          noaa_station: s.id,
        },
      });
    };
    const out = [];
    for (let i = 0; i < d.stations.length; i += 12) {
      out.push(...(await Promise.all(d.stations.slice(i, i + 12).map(read))));
    }
    const features = compact(out);
    if (features.length < 30) throw new Error(`only ${features.length} stations with a coming high tide`);
    return features;
  },
});
