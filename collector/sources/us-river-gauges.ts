import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/** The repo's 15 watch-list gauges, coordinates [lon, lat] from the NOAA NWPS gauge API (api.water.noaa.gov). */
const WATCHLIST: Record<string, [number, number]> = {
  BRKM2: [-77.1278, 38.9497], // Potomac River near Washington DC (Little Falls)
  PORM2: [-77.5431, 39.2736], // Potomac River at Point of Rocks
  HARP1: [-76.8864, 40.2547], // Susquehanna River at Harrisburg
  ALBN6: [-73.7475, 42.6461], // Hudson River at Albany
  HFDC3: [-72.6676, 41.7691], // Connecticut River at Hartford
  PTTP1: [-80.0108, 40.4394], // Ohio River at Pittsburgh
  CCNO1: [-84.5105, 39.0945], // Ohio River at Cincinnati
  EADM7: [-90.1797, 38.6289], // Mississippi River at St. Louis
  MEMT1: [-90.0775, 35.1231], // Mississippi River at Memphis
  VCKM6: [-90.9058, 32.315], // Mississippi River at Vicksburg
  NORL1: [-90.1361, 29.9347], // Mississippi River at New Orleans
  KCDM7: [-94.5881, 39.1117], // Missouri River at Kansas City
  FGON8: [-96.7833, 46.8611], // Red River of the North at Fargo
  VAPW1: [-122.6964, 45.6314], // Columbia River at Vancouver
  GUEC1: [-122.9983, 38.4994], // Russian River at Guerneville
};

/** NWS flood categories, used as the marker value. */
const CATEGORY: Record<string, number> = { no_flooding: 0, action: 1, minor: 2, moderate: 3, major: 4 };

export default defineSource({
  id: "us-river-gauges",
  name: "River gauges and floods (US)",
  repo: "ashishkesari18/riverwatch",
  category: "nature",
  theme: "weather",
  description:
    "A major US river gauge, or any NWS gauge that is at action stage or in flood right now, sized by its flood category.",
  unit: "0 = no flooding, 1 = action, 2 = minor, 3 = moderate, 4 = major flood",
  color: "#4895ef",
  license: "US public domain, source: NOAA / National Weather Service, National Water Prediction Service; code MIT",
  async collect(ctx) {
    const [latest, flooding] = await Promise.all([
      ctx.json(ctx.raw(this.repo, "main", "data/latest.json")),
      ctx.json(ctx.raw(this.repo, "main", "data/flooding_now.json")),
    ]);
    if (!Array.isArray(latest?.watchlist) || !Array.isArray(flooding?.gauges))
      throw new Error("unexpected file format");
    const gauges = new Map<string, any>();
    for (const g of flooding.gauges) gauges.set(g.lid, g);
    for (const g of latest.watchlist) gauges.set(g.lid, { ...gauges.get(g.lid), ...g, watchlist: true });

    const out: GeoFeature[] = [];
    const list = [...gauges.values()];
    for (let i = 0; i < list.length; i += 8) {
      const batch = await Promise.all(
        list.slice(i, i + 8).map(async (g) => {
          let c: [number, number] | undefined = WATCHLIST[g.lid];
          if (!c) {
            // Gauges in flood change daily, so their position is looked up at NOAA.
            try {
              const info = await ctx.json(`https://api.water.noaa.gov/nwps/v1/gauges/${g.lid}`, { timeoutMs: 20_000 });
              if (typeof info?.longitude === "number") c = [info.longitude, info.latitude];
            } catch {
              return undefined;
            }
          }
          if (!c) return undefined;
          const cat = String(g.category ?? "no_flooding");
          return point(c[0], c[1], {
            title: `${g.name}, ${g.state}`,
            value: CATEGORY[cat] ?? 0,
            label: `${g.stage} ${g.unit ?? "ft"} — ${cat.replace(/_/g, " ")}`,
            time: g.valid_time,
            url: `https://water.noaa.gov/gauges/${g.lid}`,
            extra: {
              gauge: g.lid,
              flood_stage_ft: g.flood_stage ?? null,
              change_24h_ft: typeof g.change_24h === "number" ? Math.round(g.change_24h * 100) / 100 : null,
              forecast_peak_ft: g.forecast_peak ?? null,
              watch_list: !!g.watchlist,
            },
          });
        }),
      );
      for (const f of batch) if (f) out.push(f);
    }
    return out.sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0));
  },
});
