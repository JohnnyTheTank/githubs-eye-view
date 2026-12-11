import { compact, defineSource, num, point } from "../lib/define.ts";

function githubHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  return { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

export default defineSource({
  id: "sri-lanka-river-gauges",
  name: "River levels in Sri Lanka",
  repo: "manjithahhu20/Irrigation-automatic-gauge-archive",
  category: "nature",
  theme: "weather",
  description: "An Irrigation Department river gauge in Sri Lanka with its latest water level.",
  unit: "m",
  color: "#5eead4",
  license: "unspecified",
  async collect(ctx) {
    // One CSV per gauge and month. Only the header (position) and the last rows are fetched, using the file
    // size from the tree listing, because a full month at one reading a minute is several megabytes.
    const tree = await ctx.json(`https://api.github.com/repos/${this.repo}/git/trees/master?recursive=1`, {
      headers: githubHeaders(),
    });
    const files: { path: string; size: number }[] = (tree?.tree ?? []).filter(
      (f: any) => f.path.startsWith("data/") && f.path.endsWith("_river_level.csv"),
    );
    if (!files.length) throw new Error("no river level files found");
    const range = (url: string, from: number, to: number) =>
      ctx.text(url, { headers: { range: `bytes=${from}-${to}`, "accept-encoding": "identity" } });
    const cutoff = Date.now() - 7 * 86_400_000;

    const out = [];
    for (let i = 0; i < files.length; i += 8) {
      out.push(
        ...(await Promise.all(
          files.slice(i, i + 8).map(async (f) => {
            const url = ctx.raw(this.repo, "master", f.path);
            const head = await range(url, 0, 599);
            const pos = head.match(/^# lat: (\S+)\s+lon: (\S+)/m);
            if (!pos || (Number(pos[1]) === 0 && Number(pos[2]) === 0)) return undefined;
            const tail = await range(url, Math.max(0, f.size - 400), f.size - 1);
            const last = tail.trim().split("\n").pop()?.split(",") ?? [];
            const level = num(last[2]);
            if (level === undefined || !(Date.parse(last[0] ?? "") >= cutoff)) return undefined;
            const max = num(head.match(/max_level_m: (\S+)/)?.[1]);
            return point(pos[2], pos[1], {
              title: head.match(/^# station: (.+)$/m)?.[1]?.trim() ?? f.path,
              value: level,
              label: `${level} m`,
              time: last[0],
              extra: {
                region: head.match(/region: (\S+)/)?.[1]?.replace(/_/g, " ") ?? null,
                gauge_maximum_m: max || null,
              },
            });
          }),
        )),
      );
    }
    return compact(out);
  },
});
