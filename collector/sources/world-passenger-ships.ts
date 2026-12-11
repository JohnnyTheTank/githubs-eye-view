import { defineSource } from "../lib/define.ts";
import { OCEANUS_REPO, oceanusShips } from "./_oceanus.ts";

export default defineSource({
  id: "world-passenger-ships",
  name: "Cruise ships and ferries (AIS)",
  repo: OCEANUS_REPO,
  category: "transport",
  theme: "ships",
  description:
    "Passenger ships, cruise liners and fast ferries broadcasting their position in the latest AIS snapshot.",
  unit: "knots",
  color: "#ff6ec7",
  license: "unspecified",
  collect: (ctx) => oceanusShips(ctx, ["Passenger / Cruise", "High Speed Craft"]),
});
