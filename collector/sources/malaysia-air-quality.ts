import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "manwest23/jerebunow";

type Station = {
  name: string;
  state: string;
  lat: number;
  lon: number;
  api: number | null;
  pollutant: string | null;
  readingTime: string | null;
};

const band = (api: number) =>
  api <= 50 ? "good" : api <= 100 ? "moderate" : api <= 200 ? "unhealthy" : api <= 300 ? "very unhealthy" : "hazardous";

export default defineSource({
  id: "malaysia-air-quality",
  name: "Air quality in Malaysia",
  repo: REPO,
  category: "nature",
  theme: "environment",
  description:
    "An official Malaysian air monitoring station with its latest Air Pollutant Index (haze shows up here first).",
  unit: "API",
  color: "#b8e986",
  license: "unspecified",
  async collect(ctx) {
    const data = await ctx.json<{ sample?: boolean; stations: Station[] }>(ctx.raw(REPO, "main", "data/api.json"));
    // The repository marks its own placeholder data with sample: true.
    if (data.sample !== false) throw new Error("the feed is not marked as real data");
    return compact(
      data.stations.map((s) => {
        const api = num(s.api);
        if (api === undefined || api <= 0 || api > 1000) return undefined;
        return point(num(s.lon), num(s.lat), {
          title: `${s.name}, ${s.state}`,
          value: api,
          label: `API ${api} — ${band(api)}`,
          // Reading times are Malaysian local time.
          time: s.readingTime ? `${s.readingTime}+08:00` : undefined,
          extra: { main_pollutant: s.pollutant },
        });
      }),
    );
  },
});
