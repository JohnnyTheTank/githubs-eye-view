import { compact, defineSource, num, point } from "../lib/define.ts";

/** Carbon Intensity API region id → [lon, lat] of a central town in that distribution area. */
const AT: Record<number, [number, number]> = {
  1: [-4.2, 57.5], // North Scotland (Inverness)
  2: [-3.8, 55.8], // South Scotland
  3: [-2.7, 53.8], // North West England (Preston)
  4: [-1.5, 54.8], // North East England (Durham)
  5: [-1.1, 53.9], // Yorkshire (York)
  6: [-3.5, 53.0], // North Wales and Merseyside
  7: [-3.5, 51.7], // South Wales
  8: [-1.9, 52.5], // West Midlands (Birmingham)
  9: [-0.9, 52.9], // East Midlands (Nottingham)
  10: [0.5, 52.3], // East England
  11: [-3.7, 50.8], // South West England (Exeter)
  12: [-1.3, 51.2], // South England
  13: [-0.1, 51.5], // London
  14: [0.4, 51.1], // South East England
};

export default defineSource({
  id: "britain-carbon-intensity",
  name: "How green is Britain's power",
  repo: "iarpitsri/data-ingestion-workflow",
  category: "infrastructure",
  theme: "energy",
  description:
    "Carbon dioxide per unit of electricity forecast for one of Britain's 14 grid regions in the latest half hour saved.",
  unit: "gCO₂/kWh",
  color: "#b8f25a",
  license: "unspecified",
  async collect(ctx) {
    // One folder per day (UTC); the file names carry the time of the snapshot.
    let latest: string | undefined;
    for (let back = 0; back < 7 && !latest; back++) {
      const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10).replaceAll("-", "/");
      try {
        const files = await ctx.listDir(this.repo, "main", `raw/uk_carbon/regional/${day}`);
        latest = files.filter((f) => f.name.endsWith(".json")).at(-1)?.path;
      } catch (e) {
        if (!(e instanceof Error && e.message.startsWith("HTTP 404"))) throw e;
      }
    }
    if (!latest) throw new Error("no regional carbon intensity snapshot in the last week");
    const d = await ctx.json(ctx.raw(this.repo, "main", latest));
    const slot = d?.data?.[0];
    if (!Array.isArray(slot?.regions)) throw new Error("carbon intensity: no regions");
    return compact(
      slot.regions.map((r: any) => {
        const at = AT[r.regionid];
        const g = num(r.intensity?.forecast);
        if (!at || g === undefined) return undefined;
        const share = (fuel: string) => num(r.generationmix?.find((m: any) => m.fuel === fuel)?.perc) ?? null;
        return point(at[0], at[1], {
          title: r.shortname,
          value: g,
          label: `${g} gCO₂/kWh (${r.intensity.index})`,
          time: slot.from,
          url: "https://carbonintensity.org.uk/",
          extra: {
            wind_percent: share("wind"),
            solar_percent: share("solar"),
            gas_percent: share("gas"),
            nuclear_percent: share("nuclear"),
            imports_percent: share("imports"),
            source: "National Energy System Operator Carbon Intensity API (CC BY 4.0)",
          },
        });
      }),
    );
  },
});
