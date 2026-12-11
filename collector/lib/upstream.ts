/**
 * Asks GitHub when the files a source reads last changed (ADR 0025). The collector records the reads;
 * the answers come from the GraphQL API in a few batched queries.
 */

export interface Reads {
  /** Files and folders requested through ctx.raw() and ctx.listDir(). */
  files: { repo: string; branch: string; path: string }[];
  /** True when the source also fetched an address of another kind (release asset, Pages site, …). */
  direct: boolean;
}

export type GraphQL = ((query: string) => Promise<{ data?: Record<string, any> | null }>) & {
  /** Once aborted, no more queries are asked and the dates found so far are returned. */
  signal?: AbortSignal;
};

type Lookup = { repo: string; branch?: string; path?: string };

const BATCH = 20;
const PARALLEL = 4;

/**
 * What to ask about one source: the files it read from its own repository (or, if none, from others), and
 * the repository itself when there is no file or something was fetched another way.
 */
export function lookupsFor(repo: string, reads: Reads): Lookup[] {
  const own = reads.files.filter((f) => f.repo.toLowerCase() === repo.toLowerCase());
  const files = own.length > 0 ? own : reads.files;
  return files.length === 0 || reads.direct ? [...files, { repo }] : files;
}

const keyOf = (l: Lookup) => JSON.stringify([l.repo, l.branch ?? null, l.path ?? null]);

export function buildQuery(lookups: Lookup[]): string {
  const s = JSON.stringify;
  const parts = lookups.map((l, i) => {
    const [owner, name] = l.repo.split("/");
    const inner =
      l.path === undefined
        ? "pushedAt releases(first: 1, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt } }"
        : `object(expression: ${s(l.branch)}) { ... on Commit { history(first: 1, path: ${s(l.path)}) { nodes { committedDate } } } }`;
    return `q${i}: repository(owner: ${s(owner)}, name: ${s(name)}) { ${inner} }`;
  });
  return `query { ${parts.join("\n")} }`;
}

const newest = (dates: (string | undefined)[]) =>
  dates
    .filter((d): d is string => !!d)
    .sort()
    .at(-1);

function dateIn(node: any): string | undefined {
  return newest([
    node?.object?.history?.nodes?.[0]?.committedDate,
    node?.pushedAt,
    node?.releases?.nodes?.[0]?.createdAt,
  ]);
}

/** One date per source id; sources GitHub gives no answer for are missing from the result. */
export async function upstreamDates(
  sources: { id: string; repo: string; reads: Reads }[],
  graphql: GraphQL,
): Promise<Map<string, string>> {
  const wanted = new Map(sources.flatMap((s) => lookupsFor(s.repo, s.reads).map((l) => [keyOf(l), l] as const)));
  const found = new Map<string, string>();

  /** A query that fails as a whole (a very large history can time out) is split until the culprit is alone. */
  async function ask(batch: [string, Lookup][]): Promise<void> {
    try {
      const { data } = await graphql(buildQuery(batch.map(([, l]) => l)));
      if (!data) throw new Error("no data");
      batch.forEach(([key], i) => {
        const date = dateIn(data[`q${i}`]);
        if (date) found.set(key, date);
      });
    } catch (e) {
      if (graphql.signal?.aborted) return;
      if (batch.length === 1) {
        console.warn(`upstream date unknown for ${batch[0][1].repo}: ${e instanceof Error ? e.message : e}`);
        return;
      }
      const half = Math.ceil(batch.length / 2);
      await ask(batch.slice(0, half));
      await ask(batch.slice(half));
    }
  }

  const all = [...wanted];
  const queue = Array.from({ length: Math.ceil(all.length / BATCH) }, (_, i) => all.slice(i * BATCH, (i + 1) * BATCH));
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let batch = queue.shift(); batch && !graphql.signal?.aborted; batch = queue.shift()) await ask(batch);
    }),
  );

  if (graphql.signal?.aborted) console.warn(`upstream dates stopped early: ${graphql.signal.reason}`);
  const dates = new Map<string, string>();
  for (const s of sources) {
    const date = newest(lookupsFor(s.repo, s.reads).map((l) => found.get(keyOf(l))));
    if (date) dates.set(s.id, date);
  }
  return dates;
}

/** `signal` bounds all queries together; each one also has its own minute. */
export function githubGraphQL(token: string, signal?: AbortSignal): GraphQL {
  const ask = async (query: string) => {
    const timeout = AbortSignal.timeout(60_000);
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "user-agent": "githubs-eye-view-collector" },
      body: JSON.stringify({ query }),
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} from the GraphQL API`);
    return (await res.json()) as Awaited<ReturnType<GraphQL>>;
  };
  return Object.assign(ask, { signal });
}
