import { defineSource } from "../lib/define.ts";
import { FLYWAY_REPO, flywayDetections } from "./_flyway-risk.ts";

export default defineSource({
  id: "h5n1-wild-birds-us",
  name: "Bird flu in wild birds (US)",
  repo: FLYWAY_REPO,
  category: "nature",
  theme: "wildlife",
  description: "US counties where H5N1 bird flu was confirmed in wild birds during the latest four weeks of data.",
  unit: "detections",
  color: "#ff5cc8",
  license: "MIT",
  collect: (ctx) => flywayDetections(ctx, "wild"),
});
