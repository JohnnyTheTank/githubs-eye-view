import { defineSource } from "../lib/define.ts";
import { OCEANUS_REPO, oceanusShips } from "./_oceanus.ts";

export default defineSource({
  id: "world-cargo-ships",
  name: "Cargo ships and tankers (AIS)",
  repo: OCEANUS_REPO,
  category: "transport",
  theme: "ships",
  description:
    "Freighters, container ships and tankers broadcasting their position in the latest worldwide AIS snapshot.",
  unit: "knots",
  color: "#ffa53d",
  license: "unspecified",
  collect: (ctx) => oceanusShips(ctx, ["Cargo", "Container", "Large Container", "Tanker", "LNG Carrier"]),
});
