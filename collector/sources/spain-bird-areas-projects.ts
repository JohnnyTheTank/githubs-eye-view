import { compact, defineSource, point } from "../lib/define.ts";

interface Site {
  code: string;
  name: string;
  point?: [number, number];
  n: { notices?: number; open?: number; resolutions?: number };
}

export default defineSource({
  id: "spain-bird-areas-projects",
  name: "Projects filed on bird sanctuaries (Spain)",
  repo: "Asensio94/estado-iba",
  category: "nature",
  theme: "environment",
  description:
    "A protected bird area in Spain that energy or building projects in recent official gazette notices touch.",
  unit: "notices",
  color: "#f78fff",
  license:
    "Data under its publishers' terms, sources: European Environment Agency (Natura 2000), Boletín Oficial del Estado (BOE), IGN (CC BY 4.0) and others; code MIT",
  async collect(ctx) {
    const d = await ctx.json<{ generated?: string; sites?: Site[] }>(ctx.raw(this.repo, "main", "docs/datos/hub.json"));
    if (!Array.isArray(d.sites) || !d.sites[0]?.n) throw new Error("hub.json: unexpected format");
    return compact(
      d.sites.map((s) => {
        const notices = s.n.notices ?? 0;
        if (notices === 0 || !s.point) return undefined;
        return point(s.point[0], s.point[1], {
          title: s.name,
          value: notices,
          label: notices === 1 ? "1 notice" : `${notices} notices`,
          time: d.generated ? new Date(d.generated).toISOString() : undefined,
          url: "https://asensio94.github.io/estado-iba/",
          extra: {
            notices,
            open_for_comment: s.n.open ?? 0,
            decisions: s.n.resolutions ?? 0,
            site_code: s.code,
          },
        });
      }),
    );
  },
});
