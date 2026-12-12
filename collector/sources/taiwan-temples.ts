import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";

const BRANCH = "master";

export default defineSource({
  id: "taiwan-temples",
  name: "Temples of Taiwan",
  repo: "kiang/religion",
  category: "society",
  theme: "culture",
  description: "Registered temples in a Taiwanese township, counted from the Interior Ministry's register.",
  unit: "temples",
  color: "#ffbe0b",
  license: "CC BY, source: Ministry of the Interior, Taiwan (religion.moi.gov.tw); code MIT",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, BRANCH, "data/poi")).filter((f) => f.name.endsWith(".json"));
    if (files.length < 20) throw new Error("data/poi: county files missing");
    const out: GeoFeature[] = [];
    for (const file of files) {
      const fc = await ctx.json(ctx.raw(this.repo, BRANCH, file.path));
      const county = file.name.replace(".json", "");
      const towns = new Map<string, { lon: number; lat: number; n: number; deities: Map<string, number> }>();
      for (const f of fc.features ?? []) {
        // The register also names a responsible person per temple; none of that leaves this function.
        const p = f.properties ?? {};
        if (p.類型 !== "寺廟") continue;
        const lon = num(p.WGS84X);
        const lat = num(p.WGS84Y);
        const town = String(p.地址 ?? "")
          .replace(county, "")
          .match(/^.{1,3}?[鄉鎮市區]/)?.[0];
        if (!town || lon === undefined || lat === undefined || lon < 118 || lon > 122.5 || lat < 21.5 || lat > 26.5) {
          continue;
        }
        const t = towns.get(town) ?? { lon: 0, lat: 0, n: 0, deities: new Map() };
        t.lon += lon;
        t.lat += lat;
        t.n++;
        const deity = String(p.主祀神祇 ?? "").trim();
        if (deity) t.deities.set(deity, (t.deities.get(deity) ?? 0) + 1);
        towns.set(town, t);
      }
      for (const [town, t] of towns) {
        const top = [...t.deities].sort((a, b) => b[1] - a[1]).slice(0, 3);
        const f = point(t.lon / t.n, t.lat / t.n, {
          title: `${county}${town}`,
          value: t.n,
          label: t.n === 1 ? "1 temple" : `${t.n} temples`,
          extra: { temples: t.n, most_venerated: top.map(([d, n]) => `${d} (${n})`).join(", ") || null },
        });
        if (f) out.push(f);
      }
    }
    return out;
  },
});
