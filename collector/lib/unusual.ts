/**
 * "Unusual today" (docs/features/unusual-today.md, ADR 0044): which layers have clearly more, fewer or larger
 * things today than on the days before. Pure statistics, shared by the build (which writes data/unusual.json) and
 * the tests; the browser only reads the file.
 */

/** Past days with data that a layer needs before it can be judged: fewer days say nothing about "usual". */
export const MIN_DAYS = 7;
/** How far from the median, in robust standard deviations, counts as clear. */
export const MIN_SCORE = 4;
/** And by how much, as a factor: at least half as much again, or at most two thirds. */
export const MIN_FACTOR = 1.5;
/** A count must differ by at least this many features, so that small layers do not flag on a handful of dots. */
export const MIN_DIFFERENCE = 10;
/** The spread is never taken smaller than this share of the median: a layer that hardly ever changes is not "usual to the dot". */
const SPREAD_FLOOR = 0.1;
/** The most layers listed. */
export const MAX_ITEMS = 12;
/** MAD → standard deviation for normally distributed data. */
const MAD_SCALE = 1.4826;

/** What one day of one layer comes to. */
export interface Summary {
  /** Features of the merged layer. */
  count: number;
  /** Mean of the features' numeric `value`, when at least half of them have one. */
  mean?: number;
}

export type Metric = "count" | "value";

/** One flagged layer. */
export interface Unusual {
  layer: string;
  metric: Metric;
  /** Today's number, and the median of the past days. */
  today: number;
  typical: number;
  /** today / typical: above 1 is more, below 1 is less. */
  factor: number;
}

/** The file the build writes (`data/unusual.json`). */
export interface UnusualFile {
  /** The day of the data compared. */
  day: string;
  /** How many past days the layers were compared with at most. */
  days: number;
  items: Unusual[];
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Median absolute deviation: the robust counterpart of the standard deviation (about 0.6745 of it for normal data). */
export function mad(values: number[], centre = median(values)): number {
  return median(values.map((v) => Math.abs(v - centre)));
}

/** A layer's count and mean value on one day. */
export function summarise(features: { properties: Record<string, unknown> | null }[]): Summary {
  const values = features
    .map((f) => f.properties?.value)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const summary: Summary = { count: features.length };
  if (values.length > 0 && values.length >= features.length / 2) {
    summary.mean = values.reduce((a, b) => a + b, 0) / values.length;
  }
  return summary;
}

/**
 * Whether `today` stands out from `past`, the same number on the days before: by more than `MIN_SCORE` robust
 * standard deviations and by `MIN_FACTOR`. Undefined for too little history, a median of zero, or no clear outlier.
 */
export function assess(
  past: number[],
  today: number,
  { minDifference = 0 }: { minDifference?: number } = {},
): { typical: number; factor: number; score: number } | undefined {
  if (past.length < MIN_DAYS || !(today > 0)) return undefined;
  const typical = median(past);
  if (!(typical > 0)) return undefined;
  const spread = Math.max(MAD_SCALE * mad(past, typical), SPREAD_FLOOR * typical);
  const score = (today - typical) / spread;
  const factor = today / typical;
  const clear = factor >= MIN_FACTOR || factor <= 1 / MIN_FACTOR;
  if (Math.abs(score) < MIN_SCORE || !clear || Math.abs(today - typical) < minDifference) return undefined;
  return { typical, factor, score };
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The layers that are unusual today, the most extreme factor first, at most `MAX_ITEMS`. `past` holds one summary per
 * past day (oldest first) for every layer; a day on which a layer had nothing is left out of its baseline, so a layer
 * that did not exist yet, or a source that was down for a day, does not drag the median to zero. A layer with nothing
 * today cannot be shown and is not listed.
 */
export function findUnusual(today: Map<string, Summary>, past: Map<string, Summary>[]): Unusual[] {
  const found: { item: Unusual; extreme: number }[] = [];
  for (const [layer, now] of today) {
    const days = past.map((day) => day.get(layer)).filter((s): s is Summary => !!s && s.count > 0);
    const candidates: { metric: Metric; today: number; typical: number; factor: number; score: number }[] = [];
    const byCount = assess(
      days.map((s) => s.count),
      now.count,
      { minDifference: MIN_DIFFERENCE },
    );
    if (byCount) candidates.push({ metric: "count", today: now.count, ...byCount });
    // The mean value only where every day has one, so that its baseline has as many days as the count's.
    if (now.mean !== undefined && days.every((s) => s.mean !== undefined)) {
      const byValue = assess(
        days.map((s) => s.mean as number),
        now.mean,
      );
      if (byValue) candidates.push({ metric: "value", today: now.mean, ...byValue });
    }
    // One entry per layer: the stronger signal.
    const best = candidates.sort((a, b) => Math.abs(b.score) - Math.abs(a.score))[0];
    if (!best) continue;
    found.push({
      item: {
        layer,
        metric: best.metric,
        today: round(best.today),
        typical: round(best.typical),
        factor: round(best.factor),
      },
      extreme: Math.abs(Math.log(best.factor)),
    });
  }
  return found
    .sort((a, b) => b.extreme - a.extreme || a.item.layer.localeCompare(b.item.layer))
    .slice(0, MAX_ITEMS)
    .map((f) => f.item);
}

/** The file for a build: empty while the site has no past days. */
export function unusualFile(day: string, today: Map<string, Summary>, past: Map<string, Summary>[]): UnusualFile {
  return { day, days: past.length, items: findUnusual(today, past) };
}
