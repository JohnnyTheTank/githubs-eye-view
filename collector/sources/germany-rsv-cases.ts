import { defineSource } from "../lib/define.ts";
import { weeklyStateCases } from "./_rki-cases.ts";

export default defineSource({
  id: "germany-rsv-cases",
  name: "RSV cases in Germany",
  repo: "robert-koch-institut/Respiratorische_Synzytialvirusfaelle_in_Deutschland",
  category: "society",
  theme: "health",
  description: "Respiratory syncytial virus (RSV) cases notified in a German state in the last complete week.",
  unit: "cases per 100,000",
  color: "#c77dff",
  license: "CC-BY-4.0",
  collect(ctx) {
    return weeklyStateCases(ctx, ctx.raw(this.repo, "main", "IfSG_RSVfaelle.tsv"), "RSV");
  },
});
