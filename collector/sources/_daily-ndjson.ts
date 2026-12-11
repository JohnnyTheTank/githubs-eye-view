import { parseNdjson } from "../lib/csv.ts";
import type { SourceContext } from "../lib/define.ts";

/**
 * Reads the newest day file of a vincentwesley/sg-time-machine feed (data/<feed>/YYYY/MM/DD.ndjson)
 * and replays it: the first line is a keyframe, later lines are deltas (see data/SCHEMA.md upstream).
 */
export async function latestState<T = unknown>(
  ctx: SourceContext,
  repo: string,
  feed: string,
): Promise<{ time: string; state: Map<string, T> }> {
  const now = Date.now();
  // Day files are named after the Singapore date (UTC+8); look back a few days.
  for (let back = 0; back < 4; back++) {
    const d = new Date(now + 8 * 3_600_000 - back * 86_400_000).toISOString().slice(0, 10);
    const path = `data/${feed}/${d.slice(0, 4)}/${d.slice(5, 7)}/${d.slice(8, 10)}.ndjson`;
    const text = await ctx.text(ctx.raw(repo, "main", path)).catch(() => undefined);
    if (!text) continue;
    const state = new Map<string, T>();
    let time = "";
    for (const line of parseNdjson(text)) {
      if (line.k) state.clear();
      for (const [k, v] of Object.entries(line.v ?? line.set ?? {})) state.set(k, v as T);
      for (const k of line.del ?? []) state.delete(k);
      time = line.t ?? time;
    }
    if (state.size) return { time, state };
  }
  throw new Error(`${repo}: no recent ${feed} day file`);
}
