import { compact, defineSource, point } from "../lib/define.ts";

type Row = (string | number)[];

const NAMES: Record<string, string> = {
  "myocastor-coypus": "Coypu",
  "lithobates-catesbeianus": "American bullfrog",
  "trachemys-spp": "Slider turtle",
  "pseudemys-concinna": "River cooter",
  "mauremys-sinensis": "Chinese stripe-necked turtle",
  "macrochelys-temminckii": "Alligator snapping turtle",
  "pseudemys-nelsoni": "Florida red-bellied cooter",
  "chelydra-serpentina": "Common snapping turtle",
  "lepomis-macrochirus": "Bluegill",
  "micropterus-salmoides": "Largemouth bass",
  "salmo-trutta": "Brown trout",
  "procambarus-clarkii": "Red swamp crayfish",
  "lycorma-delicatula": "Spotted lanternfly",
  "solenopsis-invicta": "Red imported fire ant",
  "solenopsis-geminata": "Tropical fire ant",
  "vespa-velutina": "Yellow-legged hornet",
  "pochazia-shantungensis": "Ricaniid planthopper",
  "metcalfa-pruinosa": "Citrus flatid planthopper",
  "melanoplus-differentialis": "Differential grasshopper",
  "linepithema-humile": "Argentine ant",
  "anoplolepis-gracilipes": "Yellow crazy ant",
  "ambrosia-artemisiifolia": "Common ragweed",
  "ambrosia-trifida": "Giant ragweed",
};
const WINDOW_DAYS = 60;

/** 20261206 → "2026-12-06" */
const isoDay = (n: number) => `${n}`.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");

export default defineSource({
  id: "korea-invasive-species",
  name: "Invasive species (South Korea)",
  repo: "cirmax82-beep/korea-invasive-species-map",
  category: "nature",
  theme: "wildlife",
  description: "A designated invasive plant or animal observed in South Korea in the past two months.",
  color: "#ff4d8d",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json<{ columns?: string[]; obs?: Record<string, Row[]> }>(
      ctx.raw(this.repo, "main", "data/inat-snapshot.json"),
    );
    const col = (name: string) => d.columns?.indexOf(name) ?? -1;
    const [id, lat, lng, date] = ["id", "lat", "lng", "date"].map(col);
    if (!d.obs || id < 0 || lat < 0 || lng < 0 || date < 0) throw new Error("inat-snapshot.json: unexpected format");
    // The observer column is never read.
    const rows = Object.entries(d.obs).flatMap(([taxon, rs]) => rs.map((r) => ({ taxon, r })));
    const latest = rows.reduce((max, { r }) => Math.max(max, Number(r[date])), 0);
    const from = Number(
      new Date(Date.parse(isoDay(latest)) - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""),
    );
    return compact(
      rows
        .filter(({ r }) => Number(r[date]) >= from)
        .sort((a, b) => Number(b.r[date]) - Number(a.r[date]))
        .slice(0, 3000)
        .map(({ taxon, r }) => {
          const sci = taxon.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
          const round = (v: number) => Math.round(v * 1000) / 1000;
          return point(round(Number(r[lng])), round(Number(r[lat])), {
            title: NAMES[taxon] ?? sci,
            time: `${isoDay(Number(r[date]))}T12:00:00Z`,
            url: `https://www.inaturalist.org/observations/${r[id]}`,
            extra: { scientific_name: sci },
          });
        }),
    );
  },
});
