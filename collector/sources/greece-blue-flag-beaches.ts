import { compact, defineSource, num, point } from "../lib/define.ts";

interface BeachWeather {
  beach_name?: string;
  latitude?: number;
  longitude?: number;
  air_temp?: number;
  sea_temp?: number;
  wind_speed?: number;
  wave_height?: number;
  wave_period?: number;
  last_updated?: string;
}

export default defineSource({
  id: "greece-blue-flag-beaches",
  name: "Blue Flag beaches in Greece",
  repo: "Grigoris-kal/Blue-Flag-Beaches-Greece-Complete-App.",
  category: "nature",
  theme: "weather",
  description:
    "A Blue Flag certified beach in Greece with its latest sea temperature, wave height and air temperature.",
  color: "#38bdf8",
  unit: "°C sea",
  license: "Open-Meteo & Blue Flag Greece data; repo MIT",
  cadence: "daily",
  async collect(ctx) {
    const cache = await ctx.json<Record<string, BeachWeather>>(ctx.raw(this.repo, "main", "weather_cache.json"));
    if (!cache || typeof cache !== "object") throw new Error("Expected object in weather_cache.json");
    return compact(
      Object.entries(cache).map(([k, b]) => {
        const sea = num(b.sea_temp);
        const air = num(b.air_temp);
        const wave = num(b.wave_height);
        const parts = [
          sea !== undefined ? `${sea.toFixed(1)} °C sea` : undefined,
          air !== undefined ? `${air.toFixed(1)} °C air` : undefined,
          wave !== undefined ? `${wave.toFixed(1)} m waves` : undefined,
        ].filter(Boolean);
        return point(b.longitude, b.latitude, {
          title: b.beach_name || k,
          value: sea ?? air,
          label: parts.join(" · ") || undefined,
          time: b.last_updated,
          key: k,
          extra: {
            sea_temp_c: sea ?? null,
            air_temp_c: air ?? null,
            wave_height_m: wave ?? null,
            wind_speed_kmh: num(b.wind_speed) ?? null,
          },
        });
      }),
    );
  },
});
