import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, MAX_FEATURES, point } from "../lib/define.ts";
import { sampleByKey } from "../lib/geo.ts";

/** Closed ones, and private keepers (ADR 0008). The names are in German: "Lübeck (Tierpark - geschlossen 2010)". */
const SKIP = /geschlossen|beendet|keine Tierhaltung|privat/i;

export default defineSource({
  id: "world-zoos",
  name: "Zoos and animal parks",
  repo: "roink/zootierliste_git_scraping",
  category: "society",
  theme: "wildlife",
  description: "A zoo, aquarium, wildlife park or petting farm that is open to the public.",
  color: "#ffb347",
  license: "Names and places from Zootierliste (zootierliste.de), no terms on reuse stated; repo unspecified",
  cadence: "static",
  async collect(ctx) {
    const csv = async (path: string) => parseCsv(await ctx.text(ctx.raw(this.repo, "main", path)));
    const [places, names] = await Promise.all([csv("zoo_locations.csv"), csv("zoo_identities.csv")]);
    if (!places[0]?.zoo_id || !names[0]?.zoo_name) throw new Error("zoo tables: unexpected columns");
    const nameOf = new Map(names.map((n) => [n.zoo_id, n.zoo_name]));
    const open = places.filter((p) => p.latitude && nameOf.has(p.zoo_id) && !SKIP.test(nameOf.get(p.zoo_id) ?? ""));
    return compact(
      sampleByKey(open, MAX_FEATURES, (p) => p.zoo_id).map((p) => {
        // "Kiel (Aquarium GEOMAR)" → "Aquarium GEOMAR, Kiel": many are just called "Zoo".
        const full = nameOf.get(p.zoo_id) ?? "";
        const m = full.match(/^(.+?)\s*\((.+)\)$/);
        return point(p.longitude, p.latitude, { title: m ? `${m[2]}, ${m[1]}` : full, key: p.zoo_id });
      }),
    );
  },
});
