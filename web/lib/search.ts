/**
 * Find a thing (docs/features/feature-search.md, ADR 0046): full-text search over the titles of all features. The
 * build writes a sharded index of the titles, the web app fetches one shard per query, and `rank` picks the results.
 * Shared by the build (Node) and the web app, so it must stay free of DOM and Node APIs.
 */

/** Queries shorter than this are not searched: they match half the index. */
export const MIN_QUERY = 2;
/** A word is filed under its first this many characters, or one more where those are common (see `SPLIT_AT`). */
export const KEY_LENGTH = 2;
/** A key that more than this many titles share is split by one more character, so no file holds a crowd. */
export const SPLIT_AT = 700;
/** The index is written as this many files; a key's file is picked by a hash, so small keys share one. */
export const BUCKETS = 512;
/** Titles are cut here: a title longer than a line is not a name. */
export const MAX_TITLE = 80;
/** The same title many times in one layer (every departure of a flight number) is kept this often. */
export const MAX_SAME_TITLE = 3;
/** Layers with at least this many titles leave out the words that a quarter of their titles have: they name the layer. */
export const COMMON_FROM = 50;
export const COMMON_SHARE = 0.25;
/** Results shown at most, and how many of them one layer may take before the others get their turn. */
export const MAX_RESULTS = 30;
export const PER_LAYER = 8;

/** Letters that do not fall apart into base and accent under NFKD. */
const SPECIAL: Record<string, string> = { ß: "ss", ø: "o", đ: "d", ł: "l", æ: "ae", œ: "oe", þ: "th", ð: "d", ı: "i" };

/** Lower case, without accents: how titles and queries are compared ("Zürich" matches "zurich"). */
export function fold(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[ßøđłæœþðı]/g, (c) => SPECIAL[c]);
}

/** The words of a folded text: runs of letters and digits. */
export const wordsOf = (folded: string): string[] => folded.match(/[\p{L}\p{N}]+/gu) ?? [];

/** Words of one character, and numbers of two digits, are not filed: they are everywhere and say nothing. */
const indexable = (w: string) => w.length >= 3 || (w.length === 2 && /\D/.test(w));

/** The first `n` characters of a word. */
const head = (word: string, n: number) => Array.from(word).slice(0, n).join("");

/** The file a key is written to: FNV-1a over its characters, so the build and the page agree without a table. */
export function bucketOf(key: string): number {
  let h = 0x811c9dc5;
  for (const c of key) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h % BUCKETS;
}

/** A shard: per layer, the feature indexes (into the layer's detail chunks) and titles. */
export type ShardFile = Record<string, [index: number, title: string][]>;

/** search/index.json: how many titles are searchable, and the two-letter keys that are split into three. */
export interface SearchIndexFile {
  n: number;
  split: string[];
}

/** The titles of one layer, in feature order (index = position); anything that is no string has no title. */
export interface LayerTitles {
  id: string;
  titles: unknown[];
}

/** The words of a title that can be searched for, leaving out those that every other title of its layer has. */
function searchable(titles: unknown[]): (string | undefined)[] {
  const words = titles.map((raw) =>
    typeof raw === "string" ? wordsOf(fold(raw.trim().slice(0, MAX_TITLE))).filter(indexable) : undefined,
  );
  const have = words.filter((w) => w !== undefined).length;
  const df = new Map<string, number>();
  for (const w of words) for (const x of new Set(w)) df.set(x, (df.get(x) ?? 0) + 1);
  return words.map((w) => {
    if (!w || w.length === 0) return undefined;
    const rare = have >= COMMON_FROM ? w.filter((x) => df.get(x)! <= have * COMMON_SHARE) : w;
    // A title made of nothing but common words keeps them: it must be found by its name.
    return (rare.length > 0 ? rare : w).join(" ");
  });
}

/** The files to write: every title under the key of each of its words, keys grouped into buckets. */
export function buildIndex(layers: LayerTitles[]): { files: Map<number, ShardFile>; index: SearchIndexFile } {
  const entries: { id: string; index: number; title: string; words: string[] }[] = [];
  const crowd = new Map<string, number>();
  for (const { id, titles } of layers) {
    const kept = searchable(titles);
    const seen = new Map<string, number>();
    kept.forEach((joined, index) => {
      if (joined === undefined) return;
      const title = (titles[index] as string).trim().slice(0, MAX_TITLE);
      const times = (seen.get(title) ?? 0) + 1;
      seen.set(title, times);
      if (times > MAX_SAME_TITLE) return;
      const words = [...new Set(joined.split(" "))];
      entries.push({ id, index, title, words });
      for (const key of new Set(words.map((w) => head(w, KEY_LENGTH)))) crowd.set(key, (crowd.get(key) ?? 0) + 1);
    });
  }
  const split = new Set([...crowd].filter(([, n]) => n > SPLIT_AT).map(([key]) => key));
  const files = new Map<number, ShardFile>();
  const written = new Set<string>();
  for (const e of entries) {
    const buckets = new Set(e.words.map((w) => bucketOf(keyOf(w, split) ?? head(w, KEY_LENGTH + 1))));
    for (const b of buckets) {
      const slot = `${b}/${e.id}/${e.index}`;
      if (written.has(slot)) continue;
      written.add(slot);
      const file = files.get(b) ?? {};
      file[e.id] = [...(file[e.id] ?? []), [e.index, e.title]];
      files.set(b, file);
    }
  }
  return { files, index: { n: entries.length, split: [...split].sort() } };
}

/**
 * The key a word is filed under: its first two characters, or three where those are split. Undefined when the word
 * is too short to name a key: "ca" could be any of the three-letter keys below it.
 */
export function keyOf(word: string, split: ReadonlySet<string>): string | undefined {
  const key = head(word, KEY_LENGTH);
  if (Array.from(word).length < KEY_LENGTH) return undefined;
  if (!split.has(key)) return key;
  return Array.from(word).length > KEY_LENGTH ? head(word, KEY_LENGTH + 1) : undefined;
}

/** The words of a query that can pick a file (two characters at least), longest first. */
export const queryWords = (query: string): string[] =>
  wordsOf(fold(query))
    .filter(indexable)
    .sort((a, b) => b.length - a.length);

/**
 * Which file to fetch for a query: the one of its longest word, the most selective. Undefined while the query is too
 * short for that (one character, or two letters of a crowded key).
 */
export function queryFile(query: string, split: ReadonlySet<string>): number | undefined {
  const word = queryWords(query)[0];
  const key = word && keyOf(word, split);
  return key === undefined ? undefined : bucketOf(key);
}

export interface Thing {
  layer: string;
  index: number;
  title: string;
}

/** 0 the whole title, 1 its start, 2 each word starts a word of the title, 3 some word is inside a word. */
export type Tier = 0 | 1 | 2 | 3;

interface Scored extends Thing {
  tier: Tier;
}

function tierOf(folded: string, words: string[], q: string, qWords: string[]): Tier | undefined {
  if (folded === q) return 0;
  const inside = qWords.map((w) => (words.some((x) => x.startsWith(w)) ? 2 : folded.includes(w) ? 3 : undefined));
  if (inside.some((x) => x === undefined)) return undefined;
  if (folded.startsWith(q)) return 1;
  return Math.max(...(inside as number[])) as Tier;
}

/** Titles are folded again for every key press: remembered, a few thousand of them cost nothing. */
const wordsOfTitle = new Map<string, string>();
const normalised = (title: string) => {
  const known = wordsOfTitle.get(title);
  if (known !== undefined) return known;
  const words = wordsOf(fold(title)).join(" ");
  wordsOfTitle.set(title, words);
  return words;
};

/**
 * The best matches of a query in one shard: titles with every query word (as a word start or, behind those, anywhere),
 * ordered whole title, start of title, word starts, inside; then shorter titles first. One layer takes `perLayer`
 * places before the others get theirs, so a big layer does not push the rest out. `total` counts all matches.
 */
export function rank(
  shard: ShardFile,
  query: string,
  { limit = MAX_RESULTS, perLayer = PER_LAYER }: { limit?: number; perLayer?: number } = {},
): { things: Thing[]; total: number } {
  const q = wordsOf(fold(query)).join(" ");
  const qWords = q.split(" ").filter((w) => w !== "");
  if (qWords.length === 0 || q.replace(/ /g, "").length < MIN_QUERY) return { things: [], total: 0 };
  const found: Scored[] = [];
  for (const [layer, entries] of Object.entries(shard)) {
    for (const [index, title] of entries) {
      const folded = normalised(title);
      const tier = tierOf(folded, folded.split(" "), q, qWords);
      if (tier !== undefined) found.push({ layer, index, title, tier });
    }
  }
  found.sort(
    (a, b) =>
      a.tier - b.tier ||
      a.title.length - b.title.length ||
      a.title.localeCompare(b.title) ||
      a.layer.localeCompare(b.layer) ||
      a.index - b.index,
  );
  const taken = new Map<string, number>();
  const chosen = new Set<Scored>();
  for (const f of found) {
    if (chosen.size >= limit) break;
    const n = taken.get(f.layer) ?? 0;
    if (n >= perLayer) continue;
    taken.set(f.layer, n + 1);
    chosen.add(f);
  }
  for (const f of found) {
    if (chosen.size >= limit) break;
    chosen.add(f);
  }
  return {
    things: found.filter((f) => chosen.has(f)).map(({ layer, index, title }) => ({ layer, index, title })),
    total: found.length,
  };
}
