import { compact, defineSource, type GeoFeature, num, pick, point } from "../lib/define.ts";

const UTILITIES: Record<string, string> = {
  aps: "Arizona Public Service",
  dixie: "Dixie Power",
  ed3: "Electrical District No. 3",
  garkane: "Garkane Energy",
  mohave: "Mohave Electric Cooperative",
  navopache: "Navopache Electric Cooperative",
  srp: "Salt River Project",
  ssvec: "Sulphur Springs Valley Electric Cooperative",
  tep: "Tucson Electric Power",
  trico: "Trico Electric Cooperative",
  ues: "UniSource Energy Services",
};

export default defineSource({
  id: "arizona-power-outages",
  name: "Power outages in Arizona",
  repo: "vmanam1/az-power-outage-archive",
  category: "infrastructure",
  theme: "energy",
  description: "A power outage on one of eleven Arizona utility outage maps in the latest hourly snapshot.",
  unit: "customers affected",
  color: "#ff9f1c",
  license: "unspecified",
  async collect(ctx) {
    const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
    const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
    const out: (GeoFeature | undefined)[] = [];
    let fresh = 0;
    for (const [code, utility] of Object.entries(UTILITIES)) {
      // The folders hold more files than the contents API lists, so use the tree API.
      const tree = await ctx.json(`https://api.github.com/repos/${this.repo}/git/trees/main:data/${code}`, { headers });
      const name = (tree.tree as { path: string }[])
        .map((t) => t.path)
        .filter((p) => p.endsWith(".json"))
        .sort()
        .at(-1);
      if (!name) continue;
      // File names are the local (UTC-7) snapshot time, e.g. 2026-12-10_17-07.json.
      const at = new Date(`${name.slice(0, 10)}T${name.slice(11, 16).replace("-", ":")}:00-07:00`);
      if (!(Date.now() - at.getTime() < 3 * 86_400_000)) continue;
      fresh++;
      const d = await ctx.json(ctx.raw(this.repo, "main", `data/${code}/${name}`));
      for (const o of d.outages ?? []) {
        if (o.event === "Restored" || o.cause === "NO OUTAGE" || o.restored_time) continue;
        const n = num(o.customers);
        const where = o.city ?? (typeof o.boundary === "string" ? o.boundary : undefined);
        out.push(
          // About 1 km of precision: a one-customer outage must not point at a home.
          point(num(o.longitude)?.toFixed(2), num(o.latitude)?.toFixed(2), {
            title: where ? `${where} (${utility})` : utility,
            value: n,
            label: n !== undefined ? `${n} customers` : undefined,
            time: at.toISOString(),
            extra: pick({ utility, cause: o.cause, started: o.start_time, expected_end: o.etr }, [
              "utility",
              "cause",
              "started",
              "expected_end",
            ]),
          }),
        );
      }
    }
    if (!fresh) throw new Error("no snapshot from the last three days");
    return compact(out);
  },
});
