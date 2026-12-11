import { parseCsv } from "../lib/csv.ts";
import type { SourceContext } from "../lib/define.ts";

export const OURAIRPORTS_REPO = "davidmegginson/ourairports-data";

export async function ourAirportsCsv(ctx: SourceContext, file: string): Promise<Record<string, string>[]> {
  const rows = parseCsv(await ctx.text(ctx.raw(OURAIRPORTS_REPO, "main", file)), ",");
  if (!rows.length) throw new Error(`${file} is empty`);
  return rows;
}
