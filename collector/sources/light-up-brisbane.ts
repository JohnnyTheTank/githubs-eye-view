import { XMLParser } from "fast-xml-parser";
import { compact, defineSource, point } from "../lib/define.ts";

/**
 * Landmarks lit by Brisbane City Council [lon, lat], from well-known locations. The feed carries Google Maps
 * coordinates for some venues; those win when present.
 */
const LANDMARKS: Record<string, [number, number]> = {
  "story bridge": [153.0358, -27.4633],
  "victoria bridge": [153.0188, -27.4723],
  "reddacliff place": [153.0231, -27.471],
  "kangaroo point bridge": [153.0322, -27.4773],
  "brisbane city hall": [153.0235, -27.4689],
  "king george square": [153.0239, -27.4683],
  "william jolly bridge": [153.013, -27.4687],
  "kurilpa bridge": [153.017, -27.4707],
  "tropical dome": [152.9757, -27.4753],
};

function landmarkCoords(location: string, html: string): [number, number] | undefined {
  const m = /maps\.google\.com\/\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(html);
  if (m) return [Number(m[2]), Number(m[1])];
  const key = location.toLowerCase();
  for (const [name, c] of Object.entries(LANDMARKS)) if (key.includes(name)) return c;
  return undefined;
}

export default defineSource({
  id: "light-up-brisbane",
  name: "Light up Brisbane",
  repo: "drzax/light-up-brisbane",
  category: "society",
  theme: "culture",
  description: "A Brisbane landmark and the colours it is lit in tonight (or next), with the cause it supports.",
  color: "#ff5ef7",
  license: "unspecified",
  async collect(ctx) {
    const xml = await ctx.text(ctx.raw(this.repo, "main", "data.xml"));
    const doc = new XMLParser({ ignoreAttributes: true, parseTagValue: false }).parse(xml.replace(/^﻿/, ""));
    const raw = doc?.rss?.channel?.item;
    if (!raw) throw new Error("data.xml: no RSS items");
    const items: any[] = Array.isArray(raw) ? raw : [raw];
    const now = Date.now();

    // Per landmark: the light-up running now, else the next one, else the most recent past one.
    const best = new Map<string, { item: any; start: number; end: number; rank: number }>();
    for (const it of items) {
      const location = String(it["xCal:location"] ?? "").trim();
      const start = Date.parse(it["xCal:dtstart"]);
      const end = Date.parse(it["xCal:dtend"] ?? it["xCal:dtstart"]);
      if (!location || !Number.isFinite(start)) continue;
      // rank: 0 = now, 1 = upcoming (sooner is better), 2 = past (later is better)
      const rank = start <= now && now < end ? 0 : start > now ? 1 : 2;
      const prev = best.get(location);
      const better =
        !prev ||
        rank < prev.rank ||
        (rank === prev.rank && (rank === 1 ? start < prev.start : rank === 2 ? start > prev.start : false));
      if (better) best.set(location, { item: it, start, end, rank });
    }

    return compact(
      [...best].map(([location, { item, start, rank }]) => {
        const c = landmarkCoords(location, String(item.description ?? ""));
        if (!c) return undefined;
        const text = String(item["xCal:description"] ?? "").trim();
        const firstLine = text.split("\n")[0].replace(/\s+/g, " ").trim();
        const colours = /lit (?:up )?(?:in )?(.+?) (?:to|for|in) /i.exec(firstLine)?.[1];
        return point(c[0], c[1], {
          title: location.replace(/,\s*(Brisbane City|Kangaroo Point)$/, ""),
          label: colours ?? String(item.title ?? ""),
          time: new Date(start).toISOString(),
          url: typeof item.link === "string" ? item.link : undefined,
          extra: {
            occasion: String(item.title ?? ""),
            when: rank === 0 ? "now" : rank === 1 ? "upcoming" : "past",
            date: String(item["x-trumba:formatteddatetime"] ?? ""),
            details: firstLine,
          },
        });
      }),
    );
  },
});
