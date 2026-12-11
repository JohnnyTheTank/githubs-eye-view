import { compact, defineSource, type GeoFeature, point } from "../lib/define.ts";

export default defineSource({
  id: "speedtest-servers",
  name: "Speedtest servers",
  repo: "crazyuploader/Speedtest-Servers",
  category: "infrastructure",
  theme: "internet",
  description: "An Ookla Speedtest server that internet providers' test lists offered in the last two weeks.",
  color: "#00c2ff",
  license: "MIT",
  async collect(ctx) {
    const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
    // One folder per internet provider.
    const tree = await ctx.json(`https://api.github.com/repos/${this.repo}/git/trees/main:data`, { headers });
    const isps = (tree.tree as { path: string; type: string }[]).filter((t) => t.type === "tree").map((t) => t.path);
    if (!isps.length) throw new Error("no provider folders");
    const servers = new Map<string, any>();
    for (let i = 0; i < isps.length; i += 10) {
      const files = await Promise.all(
        isps.slice(i, i + 10).map((isp) => ctx.json(ctx.raw(this.repo, "main", `data/${isp}/servers.json`))),
      );
      for (const f of files) {
        if (!(Date.now() - Date.parse(f.updated_at) < 14 * 86_400_000)) continue;
        for (const s of f.servers ?? []) servers.set(s.id, s);
      }
    }
    if (!servers.size) throw new Error("no recently updated server list");
    const out: (GeoFeature | undefined)[] = [...servers.values()].map((s) =>
      point(s.lon, s.lat, {
        title: `${s.sponsor} (${s.name})`,
        url: `https://github.com/${this.repo}`,
        extra: { city: s.name, country: s.country, host: s.hostname },
      }),
    );
    return compact(out);
  },
});
