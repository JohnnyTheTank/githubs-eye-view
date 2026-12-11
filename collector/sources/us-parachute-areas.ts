import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "us-parachute-areas",
  name: "US parachute jumping areas",
  repo: "ddv5725910/3DWeather-Aviation-Data",
  category: "transport",
  theme: "flights",
  description: "A published parachute jumping area in the United States that pilots are told to watch out for.",
  unit: "ft max altitude",
  color: "#f2ff59",
  license: "unspecified",
  async collect(ctx) {
    const js = await ctx.text(`https://github.com/${this.repo}/releases/download/aviation-live-data/pja.js`);
    // "window.PJA_DATA=[[lat, lon, radius_nm, altitude_ft, reference, name], …];"
    const rows = JSON.parse(js.slice(js.indexOf("=") + 1).replace(/;\s*$/, ""));
    if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw new Error("unexpected pja.js format");
    return compact(
      rows.map(([lat, lon, radius, alt, , name]: unknown[]) =>
        point(lon, lat, {
          title: String(name),
          value: num(alt),
          label: num(alt) ? `up to ${num(alt)?.toLocaleString("en-US")} ft` : undefined,
          extra: { radius_nm: num(radius) ?? null },
        }),
      ),
    );
  },
});
