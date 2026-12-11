import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

export default defineSource({
  id: "malaga-car-parks",
  name: "Free parking spaces in Málaga",
  repo: "javi-aranda/malaga-parking-data",
  category: "transport",
  theme: "transit",
  description: "Free spaces in a public car park in Málaga at the latest reading.",
  unit: "free spaces",
  color: "#6fe3ff",
  license: "unspecified",
  async collect(ctx) {
    // data/YYYY/MM/DD/parking-data-HH_MM.csv: walk down to the newest file.
    let dir = "data";
    for (let level = 0; level < 3; level++) {
      const url = `https://api.github.com/repos/${this.repo}/contents/${dir}?ref=main`;
      const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
      const items = await ctx.json<{ name: string; type: string; path: string }[]>(url, {
        headers: token ? { authorization: `Bearer ${token}` } : {},
      });
      const last = items
        .filter((i) => i.type === "dir" && /^\d+$/.test(i.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .at(-1);
      if (!last) throw new Error(`no folder under ${dir}`);
      dir = last.path;
    }
    const file = (await ctx.listDir(this.repo, "main", dir)).filter((f) => f.name.startsWith("parking-data-")).at(-1);
    if (!file) throw new Error(`no reading in ${dir}`);
    const [readings, catalog] = await Promise.all([
      ctx.text(ctx.raw(this.repo, "main", file.path)),
      ctx.text(ctx.raw(this.repo, "main", "catalogo.csv")),
    ]);
    const free = new Map(parseCsv(readings, ",").map((r) => [r.id, num(r.libres)]));
    // The folder and file name are the reading's local date and time.
    const [, y, m, d] = dir.split("/");
    const hm = file.name.match(/(\d\d)_(\d\d)/);
    const time = hm ? `${y}-${m}-${d}T${hm[1]}:${hm[2]}:00+01:00` : `${y}-${m}-${d}`;
    return compact(
      parseCsv(catalog, ",").map((p) => {
        const n = free.get(p.id);
        if (n === undefined || n < 0) return undefined;
        return point(p.longitude, p.latitude, {
          title: `Car park ${p.nombre}`,
          value: n,
          label: `${n} free`,
          time,
          extra: { city: "Málaga" },
        });
      }),
    );
  },
});
