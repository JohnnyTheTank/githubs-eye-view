import { defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "netflix-top-show",
  name: "Netflix #1 per country",
  repo: "dbready/netflix_top10",
  category: "society",
  theme: "culture",
  description: "The most-watched Netflix TV show (and film) in a country in the latest weekly top 10.",
  color: "#e50914",
  license: "unspecified",
  async collect(ctx) {
    const text = await ctx.text(ctx.raw(this.repo, "main", "all-weeks-countries.tsv"), { maxBytes: 60_000_000 });
    const lines = text.split("\n");
    const header = lines[0].replace(/^﻿/, "").trim().split("\t");
    const col = (name: string) => {
      const i = header.indexOf(name);
      if (i < 0) throw new Error(`all-weeks-countries.tsv: no column ${name}`);
      return i;
    };
    const [iIso, iName, iWeek, iCat, iRank, iShow, iSeason, iWeeks] = [
      "country_iso2",
      "country_name",
      "week",
      "category",
      "weekly_rank",
      "show_title",
      "season_title",
      "cumulative_weeks_in_top_10",
    ].map(col);
    // Only #1 rows matter: per country, the newest week's #1 for TV and for films.
    const best = new Map<string, { name: string; week: string; tv?: string[]; film?: string[] }>();
    for (let i = 1; i < lines.length; i++) {
      const f = lines[i].split("\t");
      if (f[iRank] !== "1") continue;
      const iso = f[iIso];
      const week = f[iWeek];
      let b = best.get(iso);
      if (!b || week > b.week) {
        b = { name: f[iName], week };
        best.set(iso, b);
      } else if (week < b.week) continue;
      if (f[iCat].startsWith("TV")) b.tv = f;
      else b.film = f;
    }
    const out: GeoFeature[] = [];
    for (const [iso, b] of best) {
      const c = ctx.gaz.country(iso);
      const main = b.tv ?? b.film;
      if (!c || !main) continue;
      const f = point(c.lon, c.lat, {
        title: b.name,
        label: main[iShow],
        time: new Date(b.week).toISOString(),
        extra: {
          top_tv: b.tv ? (b.tv[iSeason] && b.tv[iSeason] !== "N/A" ? b.tv[iSeason] : b.tv[iShow]) : null,
          top_film: b.film?.[iShow] ?? null,
          weeks_in_top_10: Number(main[iWeeks]) || null,
          week_of: b.week,
        },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
