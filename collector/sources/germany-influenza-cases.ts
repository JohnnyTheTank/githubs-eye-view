import { defineSource } from "../lib/define.ts";
import { weeklyStateCases } from "./_rki-cases.ts";

export default defineSource({
  id: "germany-influenza-cases",
  name: "Influenza cases in Germany",
  repo: "robert-koch-institut/Influenzafaelle_in_Deutschland",
  category: "society",
  theme: "health",
  description: "Laboratory-confirmed influenza cases notified in a German state in the last complete week.",
  unit: "cases per 100,000",
  color: "#ff7eb6",
  license: "CC-BY-4.0",
  collect(ctx) {
    return weeklyStateCases(ctx, ctx.raw(this.repo, "main", "IfSG_Influenzafaelle.tsv"), "influenza");
  },
});
