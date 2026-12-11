import { compact, defineSource, point } from "../lib/define.ts";

/** Listings read from these sites; the repository's own predictions and hand-written seeds are left out. */
const LISTINGS = ["marathon_online", "trailrunners_kr"];

/** City centres the geocoder falls back to from an organiser's phone prefix, i.e. not the venue. */
const FALLBACKS: Record<string, string> = {
  "37.5665,126.978": "광화문|시청|서울광장",
  "37.2636,127.0286": "수원",
  "37.4563,126.7052": "인천",
  "37.8813,127.7298": "춘천",
  "36.8151,127.1139": "천안",
  "36.3504,127.3845": "대전",
  "36.6424,127.489": "청주",
  "36.4801,127.289": "세종",
  "35.1796,129.0756": "부산",
  "35.5384,129.3114": "울산",
  "35.8714,128.6014": "대구",
  "35.8562,129.2247": "경주",
  "35.2279,128.6811": "창원",
  "34.9507,127.4872": "순천",
  "35.1595,126.8526": "광주",
  "35.8242,127.148": "전주",
  "33.4996,126.5312": "제주",
};

interface Race {
  name: string;
  category: string;
  event_date: string;
  is_predicted: boolean;
  distances: { label: string }[] | null;
  official_url: string | null;
  sources: string[];
  location: { venue?: string; lat: number; lng: number };
}

export default defineSource({
  id: "korea-running-races",
  name: "Running races in South Korea",
  repo: "kimhocoding/kr-run-map",
  category: "society",
  theme: "culture",
  description: "A road or trail running race announced for a coming date in South Korea.",
  color: "#ff8fd0",
  license: "unspecified (listings from roadrun.co.kr and trailrunners.kr; commercial use of the latter not allowed)",
  async collect(ctx) {
    const races = await ctx.json<Race[]>(ctx.raw(this.repo, "main", "web/public/data/races.json"));
    if (!Array.isArray(races)) throw new Error("races.json: not an array");
    const today = new Date().toISOString().slice(0, 10);
    return compact(
      races.map((r) => {
        if (r.is_predicted || r.event_date < today) return undefined;
        if (!r.sources?.some((s) => LISTINGS.includes(s))) return undefined;
        const { lat, lng, venue = "" } = r.location;
        // Leave out places the geocoder did not find: a made-up venue name or a fallback city centre.
        if (/트레일 코스$/.test(venue)) return undefined;
        const fallback = FALLBACKS[`${lat},${lng}`];
        if (fallback && !new RegExp(fallback).test(venue)) return undefined;
        const distances = (r.distances ?? []).map((x) => x.label).join(", ");
        return point(lng, lat, {
          title: r.name,
          label: r.event_date,
          time: r.event_date,
          url: r.official_url?.startsWith("http") ? r.official_url : undefined,
          extra: {
            date: r.event_date,
            kind: r.category === "trail" ? "trail" : "road",
            distances: distances || null,
            venue: venue || null,
          },
        });
      }),
    );
  },
});
