import { compact, defineSource, point } from "../lib/define.ts";
import { HttpError } from "../lib/fetch.ts";

/** Icon numbers of the bulletin, as listed in its legend (files/iconFenomeni). */
const PHENOMENA: Record<number, string> = {
  1: "Scattered or intermittent rain",
  2: "Widespread, continuous rain",
  3: "Light to moderate snow",
  4: "Heavy snow",
  5: "Isolated showers or thunderstorms",
  6: "Scattered showers or thunderstorms",
  7: "Widespread showers or thunderstorms",
  10: "Strong winds",
  11: "Gale",
  12: "Storm-force wind",
  13: "Frequent gusts",
  20: "Widespread ground frost on hills",
  21: "Widespread ground frost in the plains",
  30: "Fog at night and in the morning",
  31: "Persistent fog, also during the day",
  40: "Rough sea",
  41: "Very rough sea",
  42: "High or very high sea",
  50: "Swell building",
  51: "Swell easing",
  60: "High or noticeably rising temperatures",
  61: "Very high or sharply rising temperatures",
  62: "Low or noticeably falling temperatures",
  63: "Very low or sharply falling temperatures",
};

export default defineSource({
  id: "italy-weather-vigilance",
  name: "Significant weather expected (Italy)",
  repo: "pcm-dpc/DPC-Bollettini-Vigilanza-Meteorologica",
  category: "nature",
  theme: "weather",
  description:
    "Where Italy's civil protection expects notable weather today: wind, rough sea, snow, fog, frost or thunderstorms.",
  color: "#b8f2e6",
  license: "CC-BY-4.0",
  async collect(ctx) {
    // Each bulletin covers its day of issue and the two after it, so an older one still has a forecast for today.
    const today = Date.now();
    for (const [age, part] of ["oggi", "domani", "dopodomani"].entries()) {
      const issued = new Date(today - age * 86_400_000).toISOString().slice(0, 10);
      const name = `files/geojson/${issued.replaceAll("-", "")}_fenomeni_${part}.json`;
      let fc: any;
      try {
        fc = await ctx.json(ctx.raw(this.repo, "master", name));
      } catch (e) {
        if (e instanceof HttpError && e.status === 404) continue;
        throw e;
      }
      if (!Array.isArray(fc?.features)) throw new Error(`${name} is not a FeatureCollection`);
      const day = new Date(today).toISOString().slice(0, 10);
      return compact(
        fc.features.map((f: any) => {
          const title = PHENOMENA[f.properties?.id_fenomeno];
          if (!title) return undefined;
          return point(f.geometry.coordinates[0], f.geometry.coordinates[1], {
            title,
            time: day,
            url: "https://mappe.protezionecivile.gov.it/it/mappe-rischi/bollettino-di-vigilanza/",
            extra: { forecast_for: day, bulletin_issued: issued },
          });
        }),
      );
    }
    throw new Error("no vigilance bulletin from the last three days");
  },
});
