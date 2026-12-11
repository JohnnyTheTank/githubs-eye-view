/**
 * What went wrong in the last collection run, for the daily workflow (ADR 0022).
 *
 *   npm run report                        # summary of data/manifest.json (to the run page in Actions)
 *   npm run report -- --issues            # open and close one issue per source that keeps failing (needs gh)
 *   npm run report -- --issues --dry-run  # only say what it would do
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isOutdated, type Manifest, type ManifestEntry, STALE_DAYS } from "./lib/manifest.ts";

/** A source gets an issue once it has failed for this long. */
export const FAILING_DAYS = 3;
const LABEL = "source-failing";
/** A broken token or network must not open hundreds of issues at once. */
const MAX_NEW_ISSUES = 10;
const DAY = 86_400_000;

export interface Issue {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED";
  createdAt: string;
}

export const issueTitle = (id: string) => `Source failing: ${id}`;

/** Error messages quote upstream content: kept on one line, without backticks that would end the code span. */
const quote = (text = "") => text.replace(/`+/g, "'").replace(/\s+/g, " ").trim();

const days = (since: string, now: number) => Math.floor((now - Date.parse(since)) / DAY);

export function summarise(manifest: Manifest, now: number): string {
  const failed = manifest.sources.filter((s) => s.status === "error");
  const empty = manifest.sources.filter((s) => s.status === "empty");
  const held = manifest.sources.filter((s) => s.status === "held");
  const stale = manifest.sources
    .filter((s) => isOutdated(s.upstreamAt, now))
    .sort((a, b) => a.upstreamAt!.localeCompare(b.upstreamAt!));
  const ok = manifest.sources.length - failed.length - empty.length - held.length;
  const lines = [
    "## Collection run",
    "",
    `${ok} of ${manifest.sources.length} sources delivered data, ${failed.length} failed, ${held.length} were held back, ${empty.length} were empty.`,
    `${stale.length} have not changed upstream for ${STALE_DAYS} days.`,
  ];
  if (failed.length > 0) {
    lines.push("", "### Failed", "", "| Source | Repository | Days | Error |", "|---|---|---:|---|");
    for (const s of failed) {
      const age = s.failingSince ? days(s.failingSince, now) : 0;
      lines.push(`| ${s.id} | ${s.repo} | ${age} | \`${quote(s.error).replace(/\|/g, "\\|")}\` |`);
    }
  }
  if (held.length > 0) {
    lines.push("", "### Held back", "", ...held.map((s) => `- ${s.id}: ${s.heldCount} features instead of ${s.count}`));
  }
  if (stale.length > 0) {
    lines.push("", "### Not changed upstream", "", "| Source | Repository | Last change |", "|---|---|---|");
    for (const s of stale) lines.push(`| ${s.id} | ${s.repo} | ${s.upstreamAt!.slice(0, 10)} |`);
  }
  if (empty.length > 0) lines.push("", "### Empty", "", ...empty.map((s) => `- ${s.id} (${s.repo})`));
  return `${lines.join("\n")}\n`;
}

/**
 * One issue per series of failures: opened after FAILING_DAYS, closed when the source works again or is
 * removed. An issue that someone closed by hand is not reopened for the same series.
 */
export function planIssues(manifest: Manifest, issues: Issue[], now: number) {
  const byTitle = new Map(manifest.sources.map((s) => [issueTitle(s.id), s]));
  const open = manifest.sources.filter(
    (s) =>
      s.status === "error" &&
      s.failingSince !== undefined &&
      days(s.failingSince, now) >= FAILING_DAYS &&
      !issues.some(
        (i) => i.title === issueTitle(s.id) && (i.state === "OPEN" || i.createdAt >= (s.failingSince as string)),
      ),
  );
  const close = issues.filter((i) => i.state === "OPEN" && byTitle.get(i.title)?.status !== "error");
  return { open, close };
}

function issueBody(s: ManifestEntry): string {
  return [
    `The source \`${s.id}\` has failed in every run since ${s.failingSince?.slice(0, 10)}.`,
    "",
    `- Repository: https://github.com/${s.repo}`,
    `- Last data: ${s.updatedAt?.slice(0, 10) ?? "never"}`,
    "",
    "```",
    quote(s.error),
    "```",
    "",
    "See [Troubleshooting sources](../blob/main/docs/topics/troubleshooting-sources.md). This issue closes itself once",
    "the source delivers again.",
  ].join("\n");
}

function gh(args: string[], input?: string): string {
  return execFileSync("gh", args, { encoding: "utf8", input });
}

function syncIssues(manifest: Manifest, dryRun: boolean) {
  const listed = gh([
    "issue",
    "list",
    "--label",
    LABEL,
    "--state",
    "all",
    "--limit",
    "1000",
    "--json",
    "number,title,state,createdAt",
  ]);
  const { open, close } = planIssues(manifest, JSON.parse(listed), Date.now());
  const fresh = open.slice(0, MAX_NEW_ISSUES);
  console.log(`Issues: ${fresh.length} to open (${open.length} due), ${close.length} to close.`);
  if (dryRun) {
    for (const s of fresh) console.log(`  open  ${issueTitle(s.id)}`);
    for (const i of close) console.log(`  close #${i.number} ${i.title}`);
    return;
  }
  if (fresh.length > 0) {
    gh([
      "label",
      "create",
      LABEL,
      "--force",
      "--color",
      "d93f0b",
      "--description",
      "A source the collector cannot read",
    ]);
  }
  for (const s of fresh)
    gh(["issue", "create", "--title", issueTitle(s.id), "--label", LABEL, "--body-file", "-"], issueBody(s));
  for (const i of close)
    gh(["issue", "close", String(i.number), "--comment", "The source works again or was removed."]);
}

function main() {
  const args = process.argv.slice(2);
  const path = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "manifest.json");
  const manifest: Manifest = JSON.parse(readFileSync(path, "utf8"));
  if (args.includes("--issues")) return syncIssues(manifest, args.includes("--dry-run"));
  const summary = summarise(manifest, Date.now());
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) appendFileSync(file, summary);
  else console.log(summary);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
