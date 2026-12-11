import { unzipSync } from "fflate";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAY = 86_400_000;

/** Rows of the first sheet as { column letter: text }; the workbook uses inline strings only. */
function sheetRows(bytes: Uint8Array): Record<string, string>[] {
  const xml = unzipSync(bytes)["xl/worksheets/sheet1.xml"];
  if (!xml) throw new Error("workbook without a first sheet");
  return [...new TextDecoder().decode(xml).matchAll(/<row [^>]*>(.*?)<\/row>/gs)].map((row) => {
    const out: Record<string, string> = {};
    for (const c of row[1].matchAll(/<c r="([A-Z]+)\d+"[^>]*?(?:\/>|>(.*?)<\/c>)/gs)) {
      const v = /<t[^>]*>(.*?)<\/t>/s.exec(c[2] ?? "") ?? /<v>(.*?)<\/v>/s.exec(c[2] ?? "");
      if (v) out[c[1]] = v[1].replaceAll("&apos;", "'").replaceAll("&amp;", "&");
    }
    return out;
  });
}

export default defineSource({
  id: "who-dengue-cases",
  name: "Dengue cases by country (WHO)",
  repo: "DengueGlobalObservatory/WHOGlobal-crawler",
  category: "society",
  theme: "health",
  description: "Dengue cases a country reported to the WHO for the latest of the recent months it has reported.",
  unit: "cases in a month",
  color: "#ff9e00",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "Downloads"))
      .filter((f) => /^dengue-global-data-\d{4}-\d\d-\d\d\.xlsx$/.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name));
    const newest = files.at(-1);
    if (!newest) throw new Error("Downloads: no workbook found");
    const [header, ...rows] = sheetRows(await ctx.bytes(ctx.raw(this.repo, "main", newest.path)));
    if (header?.A !== "date" || header.F !== "iso3" || header.G !== "cases" || header.J !== "deaths")
      throw new Error(`${newest.name}: unexpected columns`);
    // Column A counts days since 1899-12-30. Reports older than four months are left out.
    const oldest = Date.now() - 125 * DAY;
    const latest = new Map<string, { month: number; row: Record<string, string> }>();
    for (const row of rows) {
      const month = Date.UTC(1899, 11, 30) + Number(row.A) * DAY;
      if (!(month > oldest) || num(row.G) === undefined) continue;
      const known = latest.get(row.F);
      if (!known || month > known.month) latest.set(row.F, { month, row });
    }
    const features = compact(
      [...latest.values()].map(({ month, row }) => {
        const country = ctx.gaz.country(row.F);
        const cases = num(row.G);
        if (!country || cases === undefined) return undefined;
        return point(country.lon, country.lat, {
          title: country.name,
          value: cases,
          label: `${cases.toLocaleString("en-US")} cases`,
          time: new Date(month).toISOString(),
          url: "https://worldhealthorg.shinyapps.io/dengue_global/",
          extra: {
            month: new Date(month).toISOString().slice(0, 7),
            confirmed: num(row.H) ?? null,
            severe: num(row.I) ?? null,
            deaths: num(row.J) ?? null,
          },
        });
      }),
    );
    if (features.length < 30) throw new Error(`${newest.name}: hardly any recent country reports`);
    return features;
  },
});
