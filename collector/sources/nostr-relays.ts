import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "nostr-relays",
  name: "Nostr relays",
  repo: "permissionlesstech/georelays",
  category: "infrastructure",
  theme: "internet",
  description: "Public Nostr relays that answered the latest crawl, grouped by the place their address maps to.",
  unit: "relays",
  color: "#b983ff",
  license: "MIT; locations derived from the DB-IP city database (db-ip.com)",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "nostr_relays.csv")));
    if (!rows.length || !("Latitude" in rows[0])) throw new Error("unexpected nostr_relays.csv");
    const places = new Map<string, { lon: number; lat: number; n: number }>();
    for (const r of rows) {
      const lat = num(r.Latitude);
      const lon = num(r.Longitude);
      if (lat === undefined || lon === undefined) continue;
      const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
      const p = places.get(key) ?? { lon, lat, n: 0 };
      p.n++;
      places.set(key, p);
    }
    return compact(
      [...places.values()].map((p) =>
        point(p.lon, p.lat, {
          title: `${p.n} Nostr relay${p.n === 1 ? "" : "s"}`,
          value: p.n,
          label: `${p.n} relay${p.n === 1 ? "" : "s"}`,
          url: `https://github.com/${this.repo}`,
        }),
      ),
    );
  },
});
