import { compact, defineSource, point } from "../lib/define.ts";

export default defineSource({
  id: "gaza-west-bank-casualties",
  name: "Gaza & West Bank death toll",
  repo: "TechForPalestine/palestine-datasets",
  category: "society",
  theme: "security",
  description: "Reported number of Palestinians killed since 7 October 2023 in the Gaza Strip and the West Bank.",
  unit: "people killed (cumulative)",
  color: "#ff4365",
  license: "unspecified",
  async collect(ctx) {
    const [gaza, westBank] = await Promise.all(
      ["casualties_daily.json", "west_bank_daily.json"].map((f) => ctx.json(ctx.raw(this.repo, "main", f))),
    );
    const g = gaza?.[gaza.length - 1];
    const w = westBank?.[westBank.length - 1];
    if (!g?.report_date || !w?.report_date) throw new Error("casualty files: unexpected format");
    const props = (title: string, d: any, extra: Record<string, number | null>) => {
      const killed = Number(d.killed_cum ?? d.ext_killed_cum);
      return {
        title,
        value: killed,
        label: `${killed.toLocaleString("en-US")} killed`,
        time: d.report_date,
        url: "https://data.techforpalestine.org/",
        extra: { injured_cum: d.injured_cum ?? d.ext_injured_cum ?? null, ...extra },
      };
    };
    return compact([
      point(34.38, 31.42, props("Gaza Strip", g, { children_killed_cum: g.ext_killed_children_cum ?? null })),
      point(
        35.25,
        31.95,
        props("West Bank", w, {
          children_killed_cum: w.killed_children_cum ?? null,
          settler_attacks_cum: w.settler_attacks_cum ?? null,
        }),
      ),
    ]);
  },
});
