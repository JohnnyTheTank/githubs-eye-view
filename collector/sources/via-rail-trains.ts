import { compact, defineSource, point } from "../lib/define.ts";

function githubHeaders(): Record<string, string> {
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  return { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s\-'(])\p{L}/gu, (m) => m.toUpperCase());
}

export default defineSource({
  id: "via-rail-trains",
  name: "VIA Rail trains",
  repo: "lchski/train-status-data",
  category: "transport",
  theme: "transit",
  description:
    "Position of every VIA Rail Canada train on the move in the latest snapshot, sized by its current delay.",
  unit: "minutes late",
  color: "#ffd400",
  license: "unspecified",
  async collect(ctx) {
    // statuses/json/ has thousands of files (the contents API stops at 1000), so ask the
    // commits API for the newest commit touching it and take the file it added.
    const api = `https://api.github.com/repos/${this.repo}`;
    const commits = await ctx.json<any[]>(`${api}/commits?path=statuses/json&per_page=1`, { headers: githubHeaders() });
    if (!commits[0]?.sha) throw new Error("no commits found");
    const commit = await ctx.json(`${api}/commits/${commits[0].sha}`, { headers: githubHeaders() });
    const file = (commit.files ?? [])
      .map((f: any) => f.filename as string)
      .filter((n: string) => /^statuses\/json\/.+\.json$/.test(n))
      .sort()
      .at(-1);
    if (!file) throw new Error("latest commit has no status file");
    const trains = await ctx.json<Record<string, any>>(ctx.raw(this.repo, "main", file));
    return compact(
      Object.entries(trains).map(([id, t]) => {
        if (!t.departed || t.arrived || t.lat == null || t.lng == null) return undefined;
        const times: any[] = t.times ?? [];
        // Delay at the last station the train has reached (eta === "ARR"), else at the next one.
        const passed = times.filter((s) => s.eta === "ARR");
        const ref = passed.at(-1) ?? times[0];
        const next = times.find((s) => s.eta !== "ARR");
        const delay = typeof ref?.diffMin === "number" ? Math.max(0, ref.diffMin) : undefined;
        const num = id.split(" ")[0];
        return point(t.lng, t.lat, {
          title: `VIA ${num}: ${titleCase(t.from ?? "")} → ${titleCase(t.to ?? "")}`,
          value: delay,
          label: delay !== undefined ? (delay === 0 ? "on time" : `${delay} min late`) : undefined,
          time: t.poll,
          extra: {
            speed_kmh: t.speed ?? null,
            next_stop: next?.station ?? null,
            next_stop_eta: next?.estimated ?? null,
            departure_date: t.instance ?? null,
          },
        });
      }),
    );
  },
});
