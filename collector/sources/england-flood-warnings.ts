import { defineSource, type GeoFeature, point } from "../lib/define.ts";

/**
 * Approximate centres [lon, lat] of English ceremonial counties, used only when the Environment Agency
 * flood-area lookup fails. Coordinates are rounded well-known county centres (own knowledge).
 */
const COUNTIES: Record<string, [number, number]> = {
  bedfordshire: [-0.45, 52.08],
  berkshire: [-1.05, 51.45],
  bristol: [-2.6, 51.45],
  buckinghamshire: [-0.8, 51.8],
  cambridgeshire: [0.05, 52.35],
  cheshire: [-2.55, 53.17],
  cornwall: [-4.85, 50.4],
  cumbria: [-2.95, 54.55],
  derbyshire: [-1.6, 53.05],
  devon: [-3.8, 50.75],
  dorset: [-2.3, 50.8],
  durham: [-1.85, 54.7],
  "east riding of yorkshire": [-0.65, 53.9],
  "east sussex": [0.3, 50.92],
  essex: [0.55, 51.8],
  gloucestershire: [-2.2, 51.85],
  "greater london": [-0.12, 51.5],
  "greater manchester": [-2.3, 53.5],
  hampshire: [-1.3, 51.05],
  herefordshire: [-2.75, 52.08],
  hertfordshire: [-0.25, 51.8],
  "isle of wight": [-1.3, 50.67],
  kent: [0.75, 51.2],
  lancashire: [-2.6, 53.85],
  leicestershire: [-1.1, 52.7],
  lincolnshire: [-0.25, 53.1],
  merseyside: [-2.95, 53.43],
  norfolk: [1.0, 52.65],
  "north yorkshire": [-1.5, 54.2],
  northamptonshire: [-0.9, 52.3],
  northumberland: [-2.05, 55.2],
  nottinghamshire: [-1.0, 53.15],
  oxfordshire: [-1.3, 51.8],
  rutland: [-0.65, 52.65],
  shropshire: [-2.75, 52.65],
  somerset: [-3.0, 51.1],
  "south yorkshire": [-1.3, 53.5],
  staffordshire: [-2.0, 52.85],
  suffolk: [1.05, 52.2],
  surrey: [-0.35, 51.25],
  "tyne and wear": [-1.55, 54.95],
  warwickshire: [-1.55, 52.3],
  "west midlands": [-1.9, 52.48],
  "west sussex": [-0.45, 50.95],
  "west yorkshire": [-1.7, 53.75],
  wiltshire: [-1.95, 51.3],
  worcestershire: [-2.2, 52.2],
};

const SEVERITY_VALUE: Record<number, number> = { 1: 3, 2: 2, 3: 1, 4: 0 };

function countyCentre(county: string): [number, number] | undefined {
  for (const part of county.split(",")) {
    const c = COUNTIES[part.trim().toLowerCase()];
    if (c) return c;
  }
  return undefined;
}

export default defineSource({
  id: "england-flood-warnings",
  name: "Flood warnings (England)",
  repo: "Cadarn/uk-ea-flood-history",
  category: "nature",
  theme: "hazards",
  description: "An Environment Agency flood alert or warning that is in force in England right now.",
  unit: "1 = flood alert, 2 = flood warning, 3 = severe flood warning",
  color: "#1e90ff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "incidents.json"));
    if (!Array.isArray(d?.items)) throw new Error("incidents.json has no items array");
    const items = d.items.filter((it: any) => it.severityLevel !== 4); // 4 = warning no longer in force
    const out: GeoFeature[] = [];
    for (let i = 0; i < items.length; i += 8) {
      const batch = await Promise.all(
        items.slice(i, i + 8).map(async (it: any) => {
          // The flood area record carries a centre point; fall back to the county centre.
          let c: [number, number] | undefined;
          const areaUrl = String(it.floodArea?.["@id"] ?? "").replace(/^http:/, "https:");
          if (areaUrl) {
            try {
              const a = await ctx.json(areaUrl, { timeoutMs: 20_000 });
              if (typeof a?.items?.long === "number") c = [a.items.long, a.items.lat];
            } catch {
              // fall through to the county table
            }
          }
          c ??= countyCentre(String(it.floodArea?.county ?? ""));
          if (!c) return undefined;
          return point(c[0], c[1], {
            title: it.description || it.floodArea?.notation || "Flood area",
            value: SEVERITY_VALUE[it.severityLevel] ?? 1,
            label: it.severity,
            time: it.timeMessageChanged ?? it.timeRaised,
            url: `https://check-for-flooding.service.gov.uk/target-area/${it.floodAreaID}`,
            extra: {
              county: it.floodArea?.county ?? null,
              river_or_sea: it.floodArea?.riverOrSea ?? null,
              tidal: !!it.isTidal,
              raised: it.timeRaised ?? null,
            },
          });
        }),
      );
      for (const f of batch) if (f) out.push(f);
    }
    return out;
  },
});
