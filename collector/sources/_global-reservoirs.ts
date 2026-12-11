import { parseCsv } from "../lib/csv.ts";
import { compact, num, point, type SourceContext } from "../lib/define.ts";

export const RESERVOIR_REPO = "Yuyang16Z/global-reservoir-scrapers";

type Row = Record<string, string>;

/** The newest of the "<prefix>_YYYY-MM-DD.csv" files of the past week (the folders are too large to list). */
export async function latestDaily(ctx: SourceContext, prefix: string): Promise<Row[]> {
  for (let age = 0; age < 8; age++) {
    const day = new Date(Date.now() - age * 86_400_000).toISOString().slice(0, 10);
    const text = await ctx.text(ctx.raw(RESERVOIR_REPO, "main", `${prefix}_${day}.csv`)).catch(() => undefined);
    const rows = text ? parseCsv(text, ",") : [];
    if (rows.length) return rows;
  }
  throw new Error(`no ${prefix} file in the past week`);
}

export async function table(ctx: SourceContext, path: string): Promise<Row[]> {
  const rows = parseCsv(await ctx.text(ctx.raw(RESERVOIR_REPO, "main", path)), ",");
  if (!rows.length) throw new Error(`${path} is empty`);
  return rows;
}

/** One marker per reservoir that has coordinates in `meta`, sized by how full it is. */
export function reservoirPoints(
  meta: Row[],
  latest: Row[],
  pick: (r: Row) => { pct?: number; date?: string; extra: Record<string, string | number | null> },
) {
  const byId = new Map(latest.map((r) => [r.reservoir_id, r]));
  return compact(
    meta.map((m) => {
      const r = byId.get(m.reservoir_id);
      if (!r) return undefined;
      const { pct, date, extra } = pick(r);
      if (pct !== undefined && (pct < 0 || pct > 200)) return undefined;
      return point(num(m.lon), num(m.lat), {
        title: (m.reservoir_name_en || m.reservoir_name || "").trim(),
        value: pct,
        label: pct === undefined ? undefined : `${Math.round(pct)}% full`,
        time: date,
        extra,
      });
    }),
  );
}
