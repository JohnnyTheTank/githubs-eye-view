import { compact, defineSource, point } from "../lib/define.ts";

const WINDOW_DAYS = 7;

export default defineSource({
  id: "indonesia-felt-earthquakes",
  name: "Felt earthquakes (Indonesia, BMKG)",
  repo: "darcien/gempa_bumi",
  category: "nature",
  theme: "hazards",
  description: "An earthquake that people in Indonesia felt during the past week, as reported by the BMKG agency.",
  unit: "magnitude",
  color: "#ff4d6d",
  license:
    "Data owned by BMKG (attribution required), source: BMKG, Indonesia's meteorology, climatology and geophysics agency; code MIT",
  async collect(ctx) {
    const d = await ctx.json<any[]>(ctx.raw(this.repo, "main", "earthquakes/bmkg_earthquakes_felt.json"));
    if (!Array.isArray(d)) throw new Error("bmkg_earthquakes_felt.json is not an array");
    const cutoff = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString();
    return compact(
      d
        .filter((q) => String(q.earthquakeAt ?? "") >= cutoff)
        .map((q) =>
          point(q.longitude, q.latitude, {
            // "Pusat gempa berada di laut 84 km BaratDaya Kabupaten Malang" → "laut 84 km BaratDaya Kabupaten Malang"
            title:
              String(q.locationInIndonesian ?? "Earthquake").replace(/^Pusat gempa berada di\s*/i, "") || "Earthquake",
            value: q.magnitude,
            label: `M${q.magnitude}`,
            time: q.earthquakeAt,
            url: q.shakeMapUrl,
            extra: { depth_km: q.depthInKm ?? null, felt_at: q.feltOnStations ?? null },
          }),
        ),
    );
  },
});
