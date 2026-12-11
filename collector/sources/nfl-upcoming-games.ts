import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

const DAYS_AHEAD = 35;

/** Stadium name → [lon, lat], from the venues' public map positions (nflverse's file has no coordinates). */
const STADIUMS: Record<string, [number, number]> = {
  "Mercedes-Benz Stadium": [-84.401, 33.755],
  "M&T Bank Stadium": [-76.623, 39.278],
  "Gillette Stadium": [-71.264, 42.091],
  "Highmark Stadium": [-78.787, 42.774],
  "Bank of America Stadium": [-80.853, 35.226],
  "Soldier Field": [-87.617, 41.862],
  "Paycor Stadium": [-84.516, 39.095],
  "Huntington Bank Field": [-81.699, 41.506],
  "AT&T Stadium": [-97.093, 32.748],
  "Empower Field at Mile High": [-105.02, 39.744],
  "Ford Field": [-83.046, 42.34],
  "Lambeau Field": [-88.062, 44.501],
  "Reliant Stadium": [-95.411, 29.685],
  "NRG Stadium": [-95.411, 29.685],
  "Lucas Oil Stadium": [-86.164, 39.76],
  "EverBank Stadium": [-81.637, 30.324],
  "GEHA Field at Arrowhead Stadium": [-94.484, 39.049],
  "SoFi Stadium": [-118.339, 33.953],
  "Wembley Stadium": [-0.28, 51.556],
  "Tottenham Hotspur Stadium": [-0.066, 51.604],
  Bernabeu: [-3.688, 40.453],
  "Melbourne Cricket Ground": [144.983, -37.82],
  "Estadio Banorte": [-99.151, 19.303],
  "Hard Rock Stadium": [-80.239, 25.958],
  "U.S. Bank Stadium": [-93.258, 44.974],
  "FC Bayern Munich Stadium": [11.625, 48.219],
  "Nissan Stadium": [-86.771, 36.166],
  "Caesars Superdome": [-90.081, 29.951],
  "MetLife Stadium": [-74.074, 40.813],
  "Stade de France": [2.36, 48.924],
  "Lincoln Financial Field": [-75.167, 39.901],
  "State Farm Stadium": [-112.263, 33.528],
  "Acrisure Stadium": [-80.016, 40.447],
  "Maracana Stadium": [-43.23, -22.912],
  "Lumen Field": [-122.332, 47.595],
  "Levi's Stadium": [-121.97, 37.403],
  "Raymond James Stadium": [-82.503, 27.976],
  "Allegiant Stadium": [-115.183, 36.091],
  "Northwest Stadium": [-76.865, 38.908],
};

export default defineSource({
  id: "nfl-upcoming-games",
  name: "Upcoming NFL games",
  repo: "nflverse/nfldata",
  category: "society",
  theme: "culture",
  description: "Stadiums with an NFL game in the next five weeks, labelled with the next matchup.",
  unit: "games (5 weeks)",
  color: "#7bff00",
  license: "unspecified",
  async collect(ctx) {
    const today = new Date().toISOString().slice(0, 10);
    const until = new Date(Date.now() + DAYS_AHEAD * 86_400_000).toISOString().slice(0, 10);
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "master", "data/games.csv")), ",");
    if (!rows[0]?.stadium) throw new Error("games.csv: no stadium column");
    const byStadium = new Map<string, Record<string, string>[]>();
    for (const g of rows) {
      if (g.gameday < today || g.gameday > until) continue;
      byStadium.set(g.stadium, [...(byStadium.get(g.stadium) ?? []), g]);
    }
    return compact(
      [...byStadium.entries()].map(([name, games]) => {
        const at = STADIUMS[name];
        if (!at) return undefined;
        games.sort((a, b) => a.gameday.localeCompare(b.gameday));
        const next = games[0];
        return point(at[0], at[1], {
          title: name,
          value: games.length,
          label: `${next.away_team} @ ${next.home_team}`,
          time: next.gameday,
          extra: {
            kickoff_eastern: `${next.gameday} ${next.gametime}`,
            week: Number(next.week),
            roof: next.roof || null,
            surface: next.surface || null,
          },
        });
      }),
    );
  },
});
