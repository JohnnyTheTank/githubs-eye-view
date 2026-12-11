import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "vpn-speeds",
  name: "VPN download speeds",
  repo: "VpnSpeedData/vpn-speed-data",
  category: "infrastructure",
  theme: "internet",
  description:
    "Median download speed measured through commercial VPN servers in a city over the last 30 days (physical locations only).",
  unit: "Mbit/s",
  color: "#35f2a1",
  license: "CC-BY-4.0",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "medians-30d.csv")));
    if (!rows.length || !("median_download_mbps" in rows[0])) throw new Error("unexpected medians-30d.csv");
    const last =
      rows
        .map((r) => r.last_success)
        .sort()
        .at(-1) ?? "";
    if (!(Date.now() - Date.parse(last) < 14 * 86_400_000)) throw new Error(`stale: last measurement ${last}`);
    const places = new Map<string, { city: string; country: string; speeds: [string, number, number | null][] }>();
    for (const r of rows) {
      const speed = num(r.median_download_mbps);
      // "Virtual" locations are hosted somewhere else than they claim.
      if (speed === undefined || r.virtual_location === "yes") continue;
      const key = `${r.country}|${r.city}`;
      const e = places.get(key) ?? { city: r.city, country: r.country, speeds: [] };
      e.speeds.push([r.provider, speed, num(r.median_ping_ms) ?? null]);
      places.set(key, e);
    }
    return compact(
      [...places.values()].map((e) => {
        const co = ctx.gaz.country(e.country);
        const at = ctx.gaz.city(e.city, co?.iso2) ?? co;
        if (!at) return undefined;
        const avg = Math.round(e.speeds.reduce((n, s) => n + s[1], 0) / e.speeds.length);
        return point(at.lon, at.lat, {
          title: `${e.city}, ${e.country}`,
          value: avg,
          label: `${avg} Mbit/s`,
          time: last,
          url: `https://github.com/${this.repo}`,
          extra: Object.fromEntries(e.speeds.map(([p, s]) => [p, `${Math.round(s)} Mbit/s`])),
        });
      }),
    );
  },
});
