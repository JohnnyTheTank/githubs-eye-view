import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "ipv4-addresses-by-country",
  name: "IPv4 addresses per country",
  repo: "ipverse/rir-ip",
  category: "infrastructure",
  theme: "internet",
  description: "IPv4 addresses that the regional internet registries have handed out to a country.",
  unit: "million addresses",
  color: "#e040fb",
  license: "CC0-1.0",
  async collect(ctx) {
    // The repo has one folder per country; the list of country codes comes from its sister repo.
    const as = parseCsv(await ctx.text(ctx.raw("ipverse/as-metadata", "master", "as.csv")), ",");
    const codes = [...new Set(as.map((r) => r["country-code"]))].filter((cc) => ctx.gaz.country(cc));
    if (codes.length < 150) throw new Error(`only ${codes.length} country codes in as.csv`);
    const load = async (cc: string) => {
      const c = ctx.gaz.country(cc);
      const url = ctx.raw(this.repo, "master", `country/${cc.toLowerCase()}/ipv4-aggregated.txt`);
      // Some registry codes have no address folder.
      const text = await ctx.text(url).catch((e) => {
        if (e?.status === 404) return "";
        throw e;
      });
      let total = 0;
      for (const line of text.split("\n")) {
        const bits = /^\d+\.\d+\.\d+\.\d+\/(\d+)/.exec(line)?.[1];
        if (bits) total += 2 ** (32 - Number(bits));
      }
      if (!c || !total) return undefined;
      const millions = Math.round(total / 1000) / 1000;
      return point(c.lon, c.lat, {
        title: c.name,
        value: millions,
        label: millions >= 1 ? `${millions.toFixed(1)} million` : total.toLocaleString("en-US"),
        url: `https://github.com/${this.repo}`,
        extra: { addresses: total },
      });
    };
    const out = [];
    for (let i = 0; i < codes.length; i += 12) out.push(...(await Promise.all(codes.slice(i, i + 12).map(load))));
    return compact(out);
  },
});
