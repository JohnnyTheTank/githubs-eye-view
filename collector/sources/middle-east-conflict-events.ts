import { defineSource } from "../lib/define.ts";
import { CONFLICT_REPO, conflictEvents } from "./_conflict-events.ts";

export default defineSource({
  id: "middle-east-conflict-events",
  name: "Reported conflict events in the Middle East",
  repo: CONFLICT_REPO,
  category: "society",
  theme: "security",
  description:
    "A strike, attack, naval incident or other event in the Middle East conflicts as reported by news agencies and the parties, compiled with AI help and labelled confirmed, disputed or unverified.",
  color: "#ff2e2e",
  license: "unspecified",
  collect: (ctx) => conflictEvents(ctx, "middle-east.json"),
});
