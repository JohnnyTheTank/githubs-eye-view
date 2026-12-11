import { defineSource, type GeoFeature, point, type SourceContext } from "../lib/define.ts";

/** File names the gazetteer does not resolve on its own. */
const ALIASES: Record<string, string> = { congo: "CG", mozambique: "MZ" };

/** Runs `fn` over `items` with at most `limit` in flight. */
async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function loadCountry(ctx: SourceContext, repo: string, path: string) {
  try {
    const list = await ctx.json(ctx.raw(repo, "main", path));
    return Array.isArray(list) ? list : undefined;
  } catch {
    return undefined;
  }
}

export default defineSource({
  id: "top-github-users-by-country",
  name: "Top GitHub developers per country",
  repo: "gayanvoice/top-github-users",
  category: "society",
  theme: "internet",
  description:
    "Total public contributions of the most active GitHub users listed for a country (aggregated; no individual users shown).",
  unit: "public contributions",
  color: "#8b949e",
  license: "unspecified",
  async collect(ctx) {
    const files = (await ctx.listDir(this.repo, "main", "cache")).filter((f) => f.name.endsWith(".json"));
    if (!files.length) throw new Error("cache/: no country files");
    const lists = await mapLimit(files, 8, (f) => loadCountry(ctx, this.repo, f.path));
    // Some countries have two files (united_states / united_states_of_america): keep the bigger list.
    const best = new Map<string, { users: any[]; file: string }>();
    files.forEach((f, i) => {
      const users = lists[i];
      if (!users?.length) return;
      const key = f.name.replace(/\.json$/, "").replace(/_+$/, "");
      const c = ctx.gaz.country(ALIASES[key] ?? key.replace(/_/g, " "));
      if (!c) return;
      const prev = best.get(c.iso2);
      if (!prev || users.length > prev.users.length) best.set(c.iso2, { users, file: f.name });
    });
    const out: GeoFeature[] = [];
    for (const [iso2, { users }] of best) {
      const c = ctx.gaz.country(iso2)!;
      let pub = 0;
      let priv = 0;
      let followers = 0;
      for (const u of users) {
        pub += Number(u.publicContributions) || 0;
        priv += Number(u.privateContributions) || 0;
        followers += Number(u.followers) || 0;
      }
      const f = point(c.lon, c.lat, {
        title: c.name,
        value: pub,
        label: pub >= 1e6 ? `${(pub / 1e6).toFixed(1)}M contributions` : `${Math.round(pub / 1000)}k contributions`,
        extra: { listed_users: users.length, public_contributions: pub, private_contributions: priv, followers },
      });
      if (f) out.push(f);
    }
    return out;
  },
});
