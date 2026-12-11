import { defineSource } from "../lib/define.ts";
import { FLYWAY_REPO, flywayDetections } from "./_flyway-risk.ts";

export default defineSource({
  id: "h5n1-poultry-flocks-us",
  name: "Bird flu in poultry flocks (US)",
  repo: FLYWAY_REPO,
  category: "nature",
  theme: "wildlife",
  description: "US counties where H5N1 bird flu was confirmed in a poultry flock during the latest four weeks of data.",
  unit: "flocks",
  color: "#ff3b3b",
  license: "MIT",
  collect: (ctx) => flywayDetections(ctx, "poultry"),
});
