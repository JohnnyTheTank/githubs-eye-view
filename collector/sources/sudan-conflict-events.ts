import { defineSource } from "../lib/define.ts";
import { CONFLICT_REPO, conflictEvents } from "./_conflict-events.ts";

export default defineSource({
  id: "sudan-conflict-events",
  name: "Reported conflict events in Sudan",
  repo: CONFLICT_REPO,
  category: "society",
  theme: "security",
  description:
    "A drone strike, attack or other event in the war in Sudan as reported by news agencies and the UN, compiled with AI help and labelled confirmed, disputed or unverified.",
  color: "#ff2e2e",
  license: "unspecified",
  collect: (ctx) => conflictEvents(ctx, "sudan.json"),
});
