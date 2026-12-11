import { defineSource } from "../lib/define.ts";
import { WASTEWATER_REPO, wastewaterLevels } from "./_wastewaterscan.ts";

export default defineSource({
  id: "wastewater-covid",
  name: "COVID-19 in US wastewater",
  repo: WASTEWATER_REPO,
  category: "society",
  theme: "health",
  description: "Latest SARS-CoV-2 level in a US sewage treatment plant's wastewater (WastewaterSCAN).",
  unit: "level 1 = not detected … 6 = very high",
  color: "#f72585",
  license: "unspecified",
  collect: (ctx) => wastewaterLevels(ctx, "SC2_N"),
});
