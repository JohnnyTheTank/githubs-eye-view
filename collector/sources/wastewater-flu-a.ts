import { defineSource } from "../lib/define.ts";
import { WASTEWATER_REPO, wastewaterLevels } from "./_wastewaterscan.ts";

export default defineSource({
  id: "wastewater-flu-a",
  name: "Influenza A in US wastewater",
  repo: WASTEWATER_REPO,
  category: "society",
  theme: "health",
  description: "Latest influenza A level in a US sewage treatment plant's wastewater (WastewaterSCAN).",
  unit: "level 1 = not detected … 6 = very high",
  color: "#4cc9f0",
  license: "unspecified",
  collect: (ctx) => wastewaterLevels(ctx, "Influenza_A"),
});
