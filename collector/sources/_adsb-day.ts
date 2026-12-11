/** Newest daily release of aviationmasters/aviationmasters-gnss-data (adsb.lol history, ODbL). */
import { gunzipSync } from "node:zlib";
import type { SourceContext } from "../lib/define.ts";

export const ADSB_DAY_REPO = "aviationmasters/aviationmasters-gnss-data";

export async function latestDay<T>(ctx: SourceContext, kind: "flights" | "routes"): Promise<T> {
  for (let back = 1; back <= 10; back++) {
    const day = new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
    let bytes: Uint8Array;
    try {
      bytes = await ctx.bytes(`https://github.com/${ADSB_DAY_REPO}/releases/download/d-${day}/${kind}-${day}.json.gz`);
    } catch (e) {
      if (e instanceof Error && e.message.startsWith("HTTP 404")) continue;
      throw e;
    }
    return JSON.parse(gunzipSync(bytes).toString("utf8")) as T;
  }
  throw new Error(`no ${kind} release in the past 10 days`);
}

/** Row of the flights file: callsign, registration, type, departure, arrival, … */
export interface DayFlights {
  day: string;
  fields: string[];
  f: [string, string, string, string, string, ...number[]][];
}
