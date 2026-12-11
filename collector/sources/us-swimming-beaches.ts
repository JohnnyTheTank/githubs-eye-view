import { compact, defineSource, num, point } from "../lib/define.ts";

const RIP = ["", "low", "moderate", "high"];

export default defineSource({
  id: "us-swimming-beaches",
  name: "US beach swimming conditions",
  repo: "Wassim1313/shoresense-data",
  category: "nature",
  theme: "weather",
  description: "A well-known US swimming beach with its water temperature, wave height and rip current risk today.",
  unit: "°F water",
  color: "#00ffc8",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "gh-pages", "summary.json"));
    if (!Array.isArray(d.beaches)) throw new Error("summary.json: no beaches");
    if (!(Date.now() - Date.parse(d.generated_utc) < 3 * 86_400_000)) {
      throw new Error(`summary.json is stale (${d.generated_utc})`);
    }
    return compact(
      (d.beaches as any[]).map((b) => {
        const water = num(b.water_f);
        const wave = num(b.wave_ft);
        if (water === undefined && wave === undefined) return undefined;
        return point(b.lon, b.lat, {
          title: `${b.name}, ${b.state}`,
          value: water,
          label: water === undefined ? `${wave} ft waves` : `${water}°F water`,
          time: d.generated_utc,
          extra: {
            wave_height_ft: wave ?? null,
            rip_current_risk: RIP[b.rip] || null,
            rip_risk_from: b.rip_official ? "National Weather Service" : "app estimate",
            air_f: num(b.air_f) ?? null,
            wind_mph: num(b.wind_mph) ?? null,
            data_by: "Atlas Labs (ShoreSense)",
          },
        });
      }),
    );
  },
});
