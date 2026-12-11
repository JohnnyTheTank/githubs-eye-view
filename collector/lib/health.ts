/**
 * Which sources need a person to look at them (ADR 0050), and the one tracking issue that says so. Pure: the manifest
 * and the existing issues go in, findings and a plan come out; `collector/report.ts` does the `gh` calls.
 */
import type { Cadence } from "./define.ts";
import { type Manifest, type ManifestEntry, STALE_DAYS } from "./manifest.ts";

const DAY = 86_400_000;

/** A source that has failed in every run for this long is failing. */
export const FAILING_DAYS = 3;
/** A source that has returned nothing in every run for this long is empty. */
export const EMPTY_DAYS = 7;
/** Days of unchanged upstream data after which a source with this cadence is stale; `static` never is. */
export const STALE_DAYS_BY_CADENCE: Record<Exclude<Cadence, "static">, number> = {
  daily: 7,
  weekly: 21,
  monthly: 75,
  yearly: 400,
};
/** A source that recovered stays on the issue, ticked, for this long. */
export const RECOVERED_DAYS = 14;
/** The issue body has a limit of 65,536 characters; a total outage must not hit it. */
export const MAX_ROWS = 100;

export const ISSUE_TITLE = "Sources needing attention";
export const ISSUE_LABEL = "source-health";

export type HealthKind = "failing" | "empty" | "stale";

export interface Finding {
  id: string;
  name: string;
  repo: string;
  kind: HealthKind;
  /** When the problem began: first failed run, first empty run, or last upstream change. */
  since: string;
  /** Whole days since `since`. */
  days: number;
  /** The error, or the date the last data came in; short, on one line. */
  detail: string;
}

/** Days after which the source's unchanged upstream data counts as stale, or undefined when it never does. */
export function staleAfter(cadence?: Cadence): number | undefined {
  if (cadence === undefined) return STALE_DAYS;
  return cadence === "static" ? undefined : STALE_DAYS_BY_CADENCE[cadence];
}

/** Error messages quote upstream content: kept on one line, without backticks that would end a code span. */
export const quote = (text = "") => text.replace(/`+/g, "'").replace(/\s+/g, " ").trim();

const daysSince = (since: string, now: number) => Math.floor((now - Date.parse(since)) / DAY);

function classify(s: ManifestEntry, now: number): Finding | undefined {
  const base = { id: s.id, name: s.name, repo: s.repo };
  if (s.status === "error" && s.failingSince && daysSince(s.failingSince, now) >= FAILING_DAYS) {
    return {
      ...base,
      kind: "failing",
      since: s.failingSince,
      days: daysSince(s.failingSince, now),
      detail: quote(s.error) || "error",
    };
  }
  if (s.status === "empty" && s.emptySince && daysSince(s.emptySince, now) >= EMPTY_DAYS) {
    return {
      ...base,
      kind: "empty",
      since: s.emptySince,
      days: daysSince(s.emptySince, now),
      detail: s.updatedAt ? `last data ${s.updatedAt.slice(0, 10)}` : "never had data",
    };
  }
  const limit = staleAfter(s.cadence);
  if (limit !== undefined && s.upstreamAt && daysSince(s.upstreamAt, now) >= limit) {
    return {
      ...base,
      kind: "stale",
      since: s.upstreamAt,
      days: daysSince(s.upstreamAt, now),
      detail: `limit ${limit} days${s.cadence ? ` (${s.cadence})` : ""}`,
    };
  }
  return undefined;
}

const ORDER: Record<HealthKind, number> = { failing: 0, empty: 1, stale: 2 };

/**
 * The sources that need attention: one finding per source, the worst problem first (failing, then empty, then stale).
 * Within a kind the longest-standing come first.
 */
export function classifySources(manifest: Manifest, now: number): Finding[] {
  return manifest.sources
    .map((s) => classify(s, now))
    .filter((f): f is Finding => f !== undefined)
    .sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || b.days - a.days || a.id.localeCompare(b.id));
}

// ---- The tracking issue ----

export interface IssueRef {
  number: number;
  state: "OPEN" | "CLOSED";
  title: string;
  body: string;
}

export type IssueAction =
  | { kind: "none" }
  | { kind: "create"; body: string }
  | { kind: "update"; number: number; body: string }
  | { kind: "reopen"; number: number; body: string; comment: string }
  | { kind: "close"; number: number; body: string; comment: string };

/** What the issue remembers between runs, in a comment at the end of its body. */
interface Memory {
  /** Ids on the issue's list. */
  listed: string[];
  /** Id → date (YYYY-MM-DD) it left the list. */
  recovered: Record<string, string>;
}

const MARK = /<!-- source-health: (\{.*?\}) -->/;

export function readMemory(body: string): Memory {
  try {
    const m = JSON.parse(MARK.exec(body)?.[1] ?? "");
    return {
      listed: Array.isArray(m.listed) ? m.listed.filter((x: unknown) => typeof x === "string") : [],
      recovered: m.recovered && typeof m.recovered === "object" ? m.recovered : {},
    };
  } catch {
    return { listed: [], recovered: {} };
  }
}

const cell = (text: string) => text.replace(/\|/g, "\\|");
const day = (iso: string) => iso.slice(0, 10);

const HEADINGS: Record<HealthKind, string> = {
  failing: `Failing (error for ${FAILING_DAYS}+ days)`,
  empty: `Empty (nothing for ${EMPTY_DAYS}+ days)`,
  stale: "Stale (upstream unchanged)",
};

/** The issue body: a table per kind with ☐ for every source that needs attention and ☑ for those that recovered. */
export function renderIssue(listed: Finding[], recovered: Record<string, string>, omitted = 0) {
  const lines = [
    "The daily run lists the sources that are failing, empty or stale. This issue is updated by the workflow; it closes",
    "when none is left. How to deal with them: [Troubleshooting sources](../blob/main/docs/topics/troubleshooting-sources.md).",
  ];
  const table = (rows: string[]) => [
    "",
    "| | Source | Repository | Since | Days | Detail |",
    "|---|---|---|---|---:|---|",
    ...rows,
  ];
  for (const kind of ["failing", "empty", "stale"] as const) {
    const rows = listed.filter((f) => f.kind === kind);
    if (rows.length === 0) continue;
    lines.push(
      "",
      `### ${HEADINGS[kind]}`,
      ...table(
        rows.map(
          (f) =>
            `| ☐ | \`${f.id}\` | [${f.repo}](https://github.com/${f.repo}) | ${day(f.since)} | ${f.days} | ${cell(f.detail)} |`,
        ),
      ),
    );
  }
  if (omitted > 0) lines.push("", `… and ${omitted} more; the longest-standing are listed.`);
  const back = Object.entries(recovered).sort(([, a], [, b]) => b.localeCompare(a));
  if (back.length > 0) {
    lines.push("", "### Recovered", ...back.map(([id, date]) => `- ☑ \`${id}\`: ${date}`));
  }
  return lines.join("\n");
}

function withMemory(text: string, listed: string[], recovered: Record<string, string>) {
  return `${text}\n\n<!-- source-health: ${JSON.stringify({ listed, recovered })} -->\n`;
}

/**
 * What to do with the tracking issue so it is the only one and says what is true today. Stateless but for the
 * memory in the issue's own body:
 *
 * - problems and no issue: open one;
 * - problems and an open issue: rewrite its body (a silent edit);
 * - problems and a closed issue: leave it closed while it lists everything that is wrong, so closing it by hand is
 *   "I know"; reopen it when a source is new on the list;
 * - no problems and an open issue: tick off what recovered, and close it.
 */
export function planHealthIssue(findings: Finding[], issues: IssueRef[], now: number): IssueAction {
  const mine = issues.filter((i) => i.title === ISSUE_TITLE).sort((a, b) => b.number - a.number);
  const open = mine.find((i) => i.state === "OPEN");
  const last = open ?? mine[0];
  const before = last ? readMemory(last.body) : { listed: [], recovered: {} };

  const shown = findings.slice(0, MAX_ROWS);
  const ids = shown.map((f) => f.id);
  const today = new Date(now).toISOString().slice(0, 10);
  const recovered: Record<string, string> = {};
  const edge = now - RECOVERED_DAYS * DAY;
  for (const [id, date] of Object.entries(before.recovered)) {
    if (!ids.includes(id) && Date.parse(date) >= edge - DAY) recovered[id] = date;
  }
  for (const id of before.listed) if (!ids.includes(id)) recovered[id] = recovered[id] ?? today;

  const full = withMemory(renderIssue(shown, recovered, findings.length - shown.length), ids, recovered);

  if (findings.length === 0) {
    if (!open) return { kind: "none" };
    return { kind: "close", number: open.number, body: full, comment: "No source needs attention any more." };
  }
  if (open) return full === open.body ? { kind: "none" } : { kind: "update", number: open.number, body: full };
  if (!last) return { kind: "create", body: full };
  const known = new Set(before.listed);
  if (ids.every((id) => known.has(id))) return { kind: "none" };
  return {
    kind: "reopen",
    number: last.number,
    body: full,
    comment: "A source needs attention that was not listed before.",
  };
}
