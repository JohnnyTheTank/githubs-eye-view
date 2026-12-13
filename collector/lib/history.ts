/** The daily archives of the map's data (ADR 0029): one release per year, one asset per day. */

/** How many days the site can show, today included. */
export const HISTORY_DAYS = 14;

export const archiveName = (day: string) => `data-${day}.tar.gz`;

export function archiveUrl(repo: string, day: string): string {
  return `https://github.com/${repo}/releases/download/archive-${day.slice(0, 4)}/${archiveName(day)}`;
}

/** Whether data from `generatedAt` is from the same day as `now`. Days are UTC days, as in the archive's names. */
export const collectedOn = (generatedAt: string, now: Date): boolean =>
  generatedAt.slice(0, 10) === now.toISOString().slice(0, 10);

/** The days before the one the current data is from, oldest first. */
export function pastDays(generatedAt: string, days = HISTORY_DAYS - 1): string[] {
  const today = Date.parse(`${generatedAt.slice(0, 10)}T00:00:00Z`);
  return Array.from({ length: days }, (_, k) => new Date(today - (days - k) * 86_400_000).toISOString().slice(0, 10));
}
