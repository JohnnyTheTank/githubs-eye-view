import { compact, defineSource, num, point } from "../lib/define.ts";

/** Every scan covers the 15 minutes before it, so one per 15 minutes counts each flash once. */
const WINDOW_MS = 15 * 60_000;

export default defineSource({
  id: "volcano-lightning",
  name: "Lightning near volcanoes",
  repo: "MendozaVolcanic/Lightning-v1",
  category: "nature",
  theme: "hazards",
  description:
    "A volcano in the Americas with the lightning flashes that the GOES-19 satellite saw close to it in the past 24 hours. Most come from ordinary storms, not eruptions.",
  unit: "flashes in 24 hours",
  color: "#f5e663",
  license:
    'NOAA GOES-19 GLM (public domain); repo without a licence, its README says "Sin licencia formal aún. Uso interno SERNAGEOMIN."',
  cadence: "daily",
  async collect(ctx) {
    const index = await ctx.json(ctx.raw(this.repo, "main", "docs/datos/index.json"));
    const latest = await ctx.json(ctx.raw(this.repo, "main", "docs/data/latest.json"));
    if (!Array.isArray(index.scans) || !Array.isArray(latest.volcanoes))
      throw new Error("lightning: unexpected format");
    const end = Date.parse(latest.scan_utc);
    if (!(Date.now() - end < 2 * 86_400_000)) throw new Error(`stale: ${latest.scan_utc}`);

    // The newest scan of each quarter of an hour; those without any alert hold no flashes near a volcano.
    const bySlot = new Map<number, any>();
    for (const s of index.scans) {
      const age = end - Date.parse(s.scan_utc);
      if (!(age >= 0 && age < 86_400_000)) continue;
      const slot = Math.floor(age / WINDOW_MS);
      const have = bySlot.get(slot);
      if (!have || s.scan_utc > have.scan_utc) bySlot.set(slot, s);
    }
    const files = [...bySlot.values()].filter((s) => s.red || s.yellow).map((s) => s.file);
    const flashes = new Map<string, number>();
    for (let i = 0; i < files.length; i += 8) {
      const scans = await Promise.all(
        // Without ctx.raw(): the upstream date comes from the two files above, not from up to 96 scans.
        files
          .slice(i, i + 8)
          .map((f) => ctx.json(`https://raw.githubusercontent.com/${this.repo}/main/docs/datos/${f}`)),
      );
      for (const scan of scans) {
        for (const v of scan.volcanoes ?? []) {
          flashes.set(v.volcano, (flashes.get(v.volcano) ?? 0) + (num(v.sources?.glm?.inner) ?? 0));
        }
      }
    }
    return compact(
      latest.volcanoes.map((v: any) => {
        // The list also names volcanoes in Asia and the Pacific, which the satellite over the Americas cannot see.
        if (!(v.lon > -150 && v.lon < -20)) return undefined;
        const n = flashes.get(v.volcano) ?? 0;
        return point(v.lon, v.lat, {
          title: v.volcano,
          value: n,
          label: n ? `${n} ${n === 1 ? "flash" : "flashes"} in 24 hours` : "no lightning in 24 hours",
          time: latest.scan_utc,
          key: v.volcano,
        });
      }),
    );
  },
});
