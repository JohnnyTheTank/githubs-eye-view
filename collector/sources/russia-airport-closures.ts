import { compact, defineSource, num, point } from "../lib/define.ts";

const REPO = "allyfragma/samolet";

/** Upstream names airports in Russian; this maps them to IATA codes for the gazetteer. */
const IATA: Record<string, string> = {
  КАЛУГА: "KLF",
  ВНУКОВО: "VKO",
  ДОМОДЕДОВО: "DME",
  САРАТОВ: "GSV",
  ПЕНЗА: "PEZ",
  ГЕЛЕНДЖИК: "GDZ",
  ТАМБОВ: "TBW",
  УЛЬЯНОВСК: "ULV",
  САМАРА: "KUF",
  СОЧИ: "AER",
  ЯРОСЛАВЛЬ: "IAR",
  КАЗАНЬ: "KZN",
  "НИЖНИЙ НОВГОРОД": "GOJ",
  БУГУЛЬМА: "UUA",
  ЖУКОВСКИЙ: "ZIA",
  ШЕРЕМЕТЬЕВО: "SVO",
  НИЖНЕКАМСК: "NBC",
  КРАСНОДАР: "KRR",
  ЧЕБОКСАРЫ: "CSY",
  УФА: "UFA",
  ВОЛГОГРАД: "VOG",
  САРАНСК: "SKX",
  ИЖЕВСК: "IJK",
  ПЕРМЬ: "PEE",
  ПСКОВ: "PKV",
  ЧЕРЕПОВЕЦ: "CEE",
  ОРЕНБУРГ: "REN",
  КИРОВ: "KVX",
  ПУЛКОВО: "LED",
  ИВАНОВО: "IWA",
  ЕКАТЕРИНБУРГ: "SVX",
  МАХАЧКАЛА: "MCX",
  ТЮМЕНЬ: "TJM",
  КОСТРОМА: "KMW",
  СУРГУТ: "SGC",
  ОМСК: "OMS",
  СОВЕТСКИЙ: "OVS",
  АСТРАХАНЬ: "ASF",
  ОРСК: "OSW",
  УРАЙ: "URJ",
  КУРГАН: "KRO",
  "ХАНТЫ-МАНСИЙСК": "HMA",
  ВЛАДИКАВКАЗ: "OGZ",
  ГРОЗНЫЙ: "GRV",
  ТОБОЛЬСК: "RMZ",
  КОТЛАС: "KSZ",
  СЫКТЫВКАР: "SCW",
  ЧЕЛЯБИНСК: "CEK",
  МАГНИТОГОРСК: "MQF",
  УХТА: "UCT",
  КОГАЛЫМ: "KGP",
  НЯГАНЬ: "NYA",
  ПЕТРОЗАВОДСК: "PES",
  АПАТИТЫ: "KVK",
  МУРМАНСК: "MMK",
  ХРАБРОВО: "KGD",
  САБЕТТА: "SBT",
  АРХАНГЕЛЬСК: "ARH",
  НАДЫМ: "NYM",
  "НОВЫЙ УРЕНГОЙ": "NUX",
  БОВАНЕНКОВО: "BVJ",
};

type Airport = {
  key: string;
  name: string;
  share: [number, number];
  hours: [number, number];
  episodes: number;
  median_min: number | null;
};

export default defineSource({
  id: "russia-airport-closures",
  name: "How often Russian airports shut",
  repo: REPO,
  category: "transport",
  theme: "flights",
  description:
    "A Russian airport and the share of the last 90 days it was closed or restricted for safety, from the air transport agency's notices.",
  unit: "% of time",
  color: "#ff5c8a",
  license: "unspecified",
  async collect(ctx) {
    // data.js is one assignment of a JSON object; it is parsed as JSON, never run.
    const script = await ctx.text(ctx.raw(REPO, "main", "data.js"));
    const data = JSON.parse(script.slice(script.indexOf("{"), script.lastIndexOf("}") + 1)) as {
      generated: string;
      days: number;
      airports: Airport[];
    };
    if (Date.now() - Date.parse(data.generated) > 14 * 86_400_000) throw new Error(`data.js is from ${data.generated}`);
    return compact(
      data.airports.map((a) => {
        const spot = ctx.gaz.airport(IATA[a.key]);
        const closed = num(a.share?.[0]);
        const limited = num(a.share?.[1]) ?? 0;
        if (!spot || closed === undefined) return undefined;
        const pct = Math.round((closed + limited) * 1000) / 10;
        return point(spot.lon, spot.lat, {
          title: `${spot.name} (${spot.iata ?? spot.icao})`,
          value: pct,
          label: `closed or restricted ${pct}% of the last ${data.days} days`,
          time: new Date(data.generated).toISOString(),
          url: "https://allyfragma.github.io/samolet/",
          extra: {
            closed_hours: num(a.hours?.[0]) ?? null,
            restricted_hours: num(a.hours?.[1]) ?? null,
            episodes: a.episodes,
            median_closure_minutes: a.median_min,
            name_russian: a.name,
          },
        });
      }),
    );
  },
});
