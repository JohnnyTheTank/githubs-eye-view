import { defineSource, type GeoFeature, validLonLat } from "../lib/define.ts";
import { ADSB_DAY_REPO, latestDay } from "./_adsb-day.ts";
import { lineGeometry } from "./_air-space.ts";

export default defineSource({
  id: "flown-flight-tracks",
  name: "Paths airliners actually flew",
  repo: ADSB_DAY_REPO,
  category: "transport",
  theme: "flights",
  description:
    "The typical ground track flown between busy airport pairs in one day, showing airways and detours around closed airspace.",
  unit: "flights that day",
  style: "line",
  color: "#8fb8ff",
  license: "ODbL-1.0",
  async collect(ctx) {
    const d = await latestDay<{ day: string; pairs: Record<string, { n: number; p: number[] }> }>(ctx, "routes");
    if (!d.pairs) throw new Error("routes: no pairs");
    const out: GeoFeature[] = [];
    const all = Object.entries(d.pairs).sort((a, b) => b[1].n - a[1].n);
    const done = new Set<string>();
    // A global quota of busy pairs plus some of every long one, so oceans are not left empty.
    let short = 0;
    let long = 0;
    for (const [pair, { n, p }] of all) {
      const [from, to] = pair.split("-");
      const key = [from, to].sort().join("-");
      if (done.has(key)) continue;
      const a = ctx.gaz.airport(from);
      const b = ctx.gaz.airport(to);
      if (!a || !b) continue;
      const isLong = Math.abs(a.lon - b.lon) > 50 || Math.abs(a.lat - b.lat) > 35;
      if (isLong ? long >= 500 : short >= 700) continue;
      // `p` is a flat list lat, lon, lat, lon …
      const path: [number, number][] = [];
      for (let i = 0; i + 1 < p.length; i += 2) {
        const c = validLonLat(p[i + 1], p[i]);
        if (c) path.push(c);
      }
      if (path.length < 3) continue;
      done.add(key);
      if (isLong) long++;
      else short++;
      out.push({
        type: "Feature",
        geometry: lineGeometry(path),
        properties: {
          title: `${a.city || a.name} → ${b.city || b.name}`,
          value: n,
          label: `${n} flight${n === 1 ? "" : "s"}`,
          time: d.day,
          extra: { airports: `${from} → ${to}` },
        },
      });
    }
    return out;
  },
});
