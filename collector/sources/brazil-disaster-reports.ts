import { compact, defineSource, point } from "../lib/define.ts";

const KINDS: Record<string, string> = {
  enxurrada_alagamento: "Flash flood",
  cheia_inundacao: "River flood",
  seca_estiagem: "Drought",
  decreto_emergencia_calamidade: "State of emergency declared",
  falta_de_agua: "Water shortage",
  deslizamento: "Landslide",
  barragem: "Dam incident",
  contaminacao_de_agua: "Water contamination",
  alerta_oficial: "Official alert",
};

export default defineSource({
  id: "brazil-disaster-reports",
  name: "Floods and droughts in the news (Brazil)",
  repo: "dlpena/clipping-eventos-criticos",
  category: "nature",
  theme: "hazards",
  description:
    "A flood, drought, dam or water supply event in a Brazilian municipality, compiled with AI help from news of the past days.",
  color: "#4d8dff",
  license: "unspecified",
  async collect(ctx) {
    const d = await ctx.json(ctx.raw(this.repo, "main", "site/dados/painel.json"));
    if (!Array.isArray(d.eventos)) throw new Error("painel.json: no events");
    // Only the structured fields are used: the AI-written titles and summaries are left out.
    return compact(
      (d.eventos as any[]).map((e) => {
        const kind = KINDS[e.tipo_evento];
        if (!kind || e.localizacao !== "município") return undefined;
        return point(e.lon, e.lat, {
          title: `${kind}: ${e.municipio}, ${e.uf}`,
          time: e.data_evento ?? e.atualizado_em,
          url: e.fontes?.[0]?.url,
          key: e.id,
          extra: { status: "reported", news_sources: e.n_fontes ?? null },
        });
      }),
    );
  },
});
