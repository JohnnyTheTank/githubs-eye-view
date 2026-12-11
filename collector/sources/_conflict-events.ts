import { compact, type GeoFeature, point, type SourceContext } from "../lib/define.ts";

/** Shared reader for romanturtle3126/world-conflicts-map, one file per conflict. */
export const CONFLICT_REPO = "romanturtle3126/world-conflicts-map";

type Event = {
  id: string;
  date: string;
  type: string;
  status: string;
  title: string;
  place: string | null;
  lat: number;
  lon: number;
  coordPrecision: string | null;
  sources: { title?: string; url?: string }[] | null;
};

const STATUS: Record<string, string> = {
  CONFIRMED: "confirmed",
  DISPUTED: "disputed",
  ONE_PARTY: "claimed by one side",
  UNVERIFIED: "unverified",
};

export async function conflictEvents(ctx: SourceContext, file: string): Promise<GeoFeature[]> {
  const d = await ctx.json<{ events: Event[] }>(ctx.raw(CONFLICT_REPO, "main", `data/${file}`));
  if (!Array.isArray(d.events)) throw new Error(`${file}: no events array`);
  // The captions can name victims, so only the headline and the facts about the report are kept (ADR 0008).
  return compact(
    d.events.map((e) =>
      point(e.lon, e.lat, {
        title: e.title,
        label: e.type,
        time: `${e.date}T12:00:00Z`,
        url: e.sources?.[0]?.url,
        key: e.id,
        extra: {
          status: STATUS[e.status] ?? e.status,
          place: e.place,
          position: e.coordPrecision,
          source: e.sources?.[0]?.title ?? null,
          sources: e.sources?.length ?? 0,
        },
      }),
    ),
  );
}
