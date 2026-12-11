/**
 * What went wrong in the last collection run, for the daily workflow (ADR 0022, 0050).
 *
 *   npm run report                        # summary of data/manifest.json (to the run page in Actions)
 *   npm run report -- --issues            # open, update or close the one issue "Sources needing attention" (needs gh)
 *   npm run report -- --issues --dry-run  # only say what it would do
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  classifySources,
  type Finding,
  ISSUE_LABEL,
  ISSUE_TITLE,
  type IssueAction,
  type IssueRef,
  planHealthIssue,
  quote,
} from "./lib/health.ts";
import type { Manifest } from "./lib/manifest.ts";

const DAY = 86_400_000;

const days = (since: string, now: number) => Math.floor((now - Date.parse(since)) / DAY);

const cell = (text: string) => text.replace(/\|/g, "\\|");

const row = (f: Finding) =>
  `| ${f.id} | ${f.kind} | ${f.repo} | ${f.since.slice(0, 10)} | ${f.days} | ${cell(f.detail)} |`;

export function summarise(manifest: Manifest, now: number): string {
  const failed = manifest.sources.filter((s) => s.status === "error");
  const empty = manifest.sources.filter((s) => s.status === "empty");
  const held = manifest.sources.filter((s) => s.status === "held");
  const ok = manifest.sources.length - failed.length - empty.length - held.length;
  const attention = classifySources(manifest, now);
  const lines = [
    "## Collection run",
    "",
    `${ok} of ${manifest.sources.length} sources delivered data, ${failed.length} failed, ${held.length} were held back, ${empty.length} were empty.`,
    `${attention.length} need attention (failing, empty or stale for long enough).`,
  ];
  if (attention.length > 0) {
    lines.push(
      "",
      "### Needing attention",
      "",
      "| Source | Problem | Repository | Since | Days | Detail |",
      "|---|---|---|---|---:|---|",
      ...attention.map(row),
    );
  }
  if (failed.length > 0) {
    lines.push("", "### Failed", "", "| Source | Repository | Days | Error |", "|---|---|---:|---|");
    for (const s of failed) {
      const age = s.failingSince ? days(s.failingSince, now) : 0;
      lines.push(`| ${s.id} | ${s.repo} | ${age} | \`${cell(quote(s.error))}\` |`);
    }
  }
  if (held.length > 0) {
    lines.push("", "### Held back", "", ...held.map((s) => `- ${s.id}: ${s.heldCount} features instead of ${s.count}`));
  }
  if (empty.length > 0) lines.push("", "### Empty", "", ...empty.map((s) => `- ${s.id} (${s.repo})`));
  return `${lines.join("\n")}\n`;
}

function gh(args: string[], input?: string): string {
  return execFileSync("gh", args, { encoding: "utf8", input });
}

const describe = (a: IssueAction) =>
  a.kind === "none" ? "nothing to do" : `${a.kind}${"number" in a ? ` #${a.number}` : ""}`;

/** One tracking issue for all sources (ADR 0050): never one per source. */
function syncIssue(manifest: Manifest, dryRun: boolean) {
  const listed = gh([
    "issue",
    "list",
    "--label",
    ISSUE_LABEL,
    "--state",
    "all",
    "--limit",
    "100",
    "--json",
    "number,title,state,body",
  ]);
  const findings = classifySources(manifest, Date.now());
  const action = planHealthIssue(findings, JSON.parse(listed) as IssueRef[], Date.now());
  console.log(`Sources needing attention: ${findings.length}; issue: ${describe(action)}.`);
  if (dryRun || action.kind === "none") return;
  if (action.kind === "create") {
    gh([
      "label",
      "create",
      ISSUE_LABEL,
      "--force",
      "--color",
      "d93f0b",
      "--description",
      "Sources that fail, stay empty or stop changing",
    ]);
    gh(["issue", "create", "--title", ISSUE_TITLE, "--label", ISSUE_LABEL, "--body-file", "-"], action.body);
    return;
  }
  const n = String(action.number);
  gh(["issue", "edit", n, "--body-file", "-"], action.body);
  if (action.kind === "close") gh(["issue", "close", n, "--comment", action.comment]);
  if (action.kind === "reopen") gh(["issue", "reopen", n, "--comment", action.comment]);
}

function main() {
  const args = process.argv.slice(2);
  const path = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "manifest.json");
  const manifest: Manifest = JSON.parse(readFileSync(path, "utf8"));
  if (args.includes("--issues")) return syncIssue(manifest, args.includes("--dry-run"));
  const summary = summarise(manifest, Date.now());
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, summary);
  else console.log(summary);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
