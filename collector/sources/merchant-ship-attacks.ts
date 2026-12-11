import { compact, defineSource, pick, point } from "../lib/define.ts";

export default defineSource({
  id: "merchant-ship-attacks",
  name: "Drone and missile attacks on merchant ships",
  repo: "YVS-AMA/MIST",
  category: "transport",
  theme: "ships",
  description:
    "A documented drone, missile or sea-drone attack on a merchant ship since 2023 (Black Sea, Red Sea, Gulf and beyond), at its approximate position.",
  color: "#ff9ecf",
  license: "unspecified",
  async collect(ctx) {
    const fc = await ctx.json(ctx.raw(this.repo, "main", "drone_attacks_merchant_ships.geojson"));
    if (!Array.isArray(fc.features)) throw new Error("drone_attacks_merchant_ships.geojson: no features");
    // An event list: every attack is kept, newest first.
    const feats = [...fc.features].sort((a: any, b: any) =>
      String(b.properties?.date ?? "").localeCompare(String(a.properties?.date ?? "")),
    );
    return compact(
      feats.map((f: any) => {
        const p = f.properties ?? {};
        const [lon, lat] = f.geometry?.coordinates ?? [];
        return point(lon, lat, {
          title: `${p.name || "Unnamed vessel"}${p.vtype ? ` (${p.vtype})` : ""}`,
          label: [p.date, p.dtype].filter(Boolean).join(" · "),
          time: p.date || undefined,
          url: String(p.sources ?? "").split(/;\s*/)[0] || undefined,
          extra: pick(
            {
              sea: p.sea,
              area: p.area,
              flag: p.flag,
              weapon: p.weapon,
              deaths: p.dead,
              sunk: p.sunk,
              imo: p.imo,
              position: p.acc,
            },
            ["sea", "area", "flag", "weapon", "deaths", "sunk", "imo", "position"],
          ),
        });
      }),
    );
  },
});
