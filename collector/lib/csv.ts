import Papa from "papaparse";

/** Parses CSV/TSV with a header row into objects. Delimiter is auto-detected. */
export function parseCsv<T = Record<string, string>>(text: string, delimiter?: string): T[] {
  const res = Papa.parse<T>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: true,
    delimiter: delimiter ?? "",
    transformHeader: (h) => h.trim(),
  });
  return res.data;
}

/**
 * Returns only the header plus the last `n` lines of a big CSV, so it parses fast. Lines are cut at every newline, so
 * this is only for files without line breaks inside quoted fields.
 */
export function tailCsv(text: string, n: number): string {
  const firstNl = text.indexOf("\n");
  // Only a header (or nothing): there are no lines to take.
  if (firstNl < 0) return text;
  const header = text.slice(0, firstNl);
  const lines = text
    .slice(firstNl + 1)
    .trimEnd()
    .split("\n");
  return [header, ...lines.slice(-n)].join("\n");
}

/** Parses newline-delimited JSON, skipping broken lines. */
export function parseNdjson<T = any>(text: string): T[] {
  const out: T[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t) continue;
    try {
      out.push(JSON.parse(t));
    } catch {
      // ignore
    }
  }
  return out;
}
