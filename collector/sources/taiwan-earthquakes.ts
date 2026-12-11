import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "taiwan-earthquakes",
  name: "Felt earthquakes (Taiwan)",
  repo: "kiang/opendata.cwa.gov.tw",
  category: "nature",
  theme: "hazards",
  description: "A numbered felt earthquake reported by Taiwan's Central Weather Administration in the past 30 days.",
  unit: "magnitude",
  color: "#ff7849",
  license: "MIT",
  async collect(ctx) {
    // One folder per Republic of China year (Gregorian year minus 1911), one file per earthquake number.
    const year = new Date().getUTCFullYear() - 1911;
    const cutoff = Date.now() - 30 * 86_400_000;
    const list = async (y: number) => ctx.listDir(this.repo, "master", `docs/cases/${y}`);
    let files = await list(year).catch(() => []);
    // Early in January the new folder is still short.
    if (files.length < 40) files = [...(await list(year - 1)), ...files];
    if (!files.length) throw new Error("no earthquake files");
    const cases = await Promise.all(files.slice(-40).map((f) => ctx.json(ctx.raw(this.repo, "master", f.path))));
    return compact(
      cases.map((c: any) => {
        const e = c.EarthquakeInfo;
        if (!e || !(Date.parse(e.OriginTime) >= cutoff)) return undefined;
        const mag = num(e.EarthquakeMagnitude?.MagnitudeValue);
        return point(e.Epicenter?.EpicenterLongitude, e.Epicenter?.EpicenterLatitude, {
          title: e.Epicenter?.Location ?? "Taiwan",
          value: mag,
          label: `M${mag}`,
          time: e.OriginTime,
          url: c.Web,
          extra: { depth_km: num(e.FocalDepth) ?? null, report: c.ReportContent ?? null },
        });
      }),
    );
  },
});
